import { weekStartsOn } from './weekstart'
import { isHour12 } from './timeformat'
import { stripTags } from './tags'
import { recordRemovals } from './trash'

// How often a task repeats. Absent means it's a one-off. 'days' recurs on a
// chosen set of weekdays (see `repeatDays`); 'monthly' recurs on the same
// day-of-month it was created (clamped to a short month's last day); 'yearly'
// recurs on the same month-and-day it was created (a Feb 29 anchor clamps to
// Feb 28 in a non-leap year); 'interval' recurs every N days counting from the
// day it was created (see `repeatEvery`) — the rest are fixed weekly/daily
// cadences. 'perWeek' is the flexible one: N times a week on whichever days
// (see `repeatEvery`), due each day until that week's count is met. 'after'
// counts from the last time it was done rather than from a fixed start: N days
// (see `repeatEvery`) after each completion, it's due again, and it stays on
// today until it's done — for the chores whose clock restarts when you do them.
export type RepeatRule = 'daily' | 'weekdays' | 'weekly' | 'days' | 'monthly' | 'yearly' | 'interval' | 'perWeek' | 'after'

// A single step within a task — a way to break one thing into the smaller
// pieces it actually takes. Each is checked off on its own; they don't drive
// the parent's completion, they just show how far along it is.
export type Subtask = {
  id: string
  text: string
  done: boolean
}

export type Task = {
  id: string
  text: string
  done: boolean
  createdDate: string // YYYY-MM-DD, local time
  completedDate?: string
  // The local time of day a one-off task was finished, as minutes since midnight
  // (0–1439) — so a look-back can read when it actually happened, not just which
  // day. Set when the task is checked off, cleared when it's un-checked. Purely a
  // record; nothing schedules or sorts the live day by it. Absent on tasks
  // finished before this was tracked, so an old completion simply carries no time.
  completedAt?: number
  note?: string // optional free-text detail the user attaches to a task
  // A repeating task ("routine") reappears each day it's due instead of
  // carrying over. It isn't completed once-and-for-all; instead each day it's
  // finished is recorded in `completions`, so it shows up fresh the next day.
  repeat?: RepeatRule
  // Which weekdays a 'days' routine recurs on (0 = Sun … 6 = Sat). Only read
  // when `repeat === 'days'`; the fixed cadences ignore it.
  repeatDays?: number[]
  // How many days apart an 'interval' routine recurs — the N in "every N days"
  // ("every other day" is 2). Counted from `createdDate`. Integer ≥ 2; only
  // read when `repeat === 'interval'`, ignored by every other cadence. A
  // 'perWeek' routine reuses it as its weekly count — the N in "3 times a
  // week" (1–6). An 'after' routine reuses it as its gap — the N in "3 days
  // after done" (1–365).
  repeatEvery?: number
  // Which week of the month a 'monthly' routine lands on, for the ones tied to a
  // weekday rather than a date — "the first Monday", "the last Friday": 1–4 for
  // the first through fourth, -1 for the last. The weekday is the one its
  // `createdDate` falls on. Absent means it recurs on a day-of-month as before.
  // Only read when `repeat === 'monthly'`.
  repeatNth?: number
  completions?: string[] // dates (YYYY-MM-DD) this routine was completed
  // The local time of day (minutes since midnight, 0–1439) a routine was
  // completed on a given date, keyed by that date. The per-day counterpart of a
  // one-off's completedAt — it rides alongside `completions` (which stays the sole
  // source of truth for streaks, counts, and history) purely so a look-back can
  // read when a routine was done that day. A date drops out when its completion
  // is undone or the day is skipped; a date with no entry simply carries no time.
  completionTimes?: Record<string, number>
  // Rest days: dates (YYYY-MM-DD) this routine was deliberately skipped. A
  // skipped due day steps out of that day's list and counts as neither done nor
  // missed — it bridges the streak rather than breaking it. Only meaningful on a
  // routine; a one-off is moved or deleted instead.
  skips?: string[]
  estimateMin?: number // optional rough time estimate, in minutes
  timeMin?: number // optional time of day, minutes since local midnight (0–1439)
  priority?: boolean // starred as important — floats to the top of the day
  subtasks?: Subtask[] // optional checklist of steps that make up the task
  // Held in the Someday list instead of on a day: a task captured without
  // committing it to a date. Someday tasks stay out of Today, carryovers,
  // upcoming days, and the tab count until they're scheduled or brought to
  // today (which clears this flag). A routine is never a someday task.
  someday?: boolean
  // A deadline (YYYY-MM-DD), distinct from the day the task sits on: when the
  // task needs to be done by, not when you plan to work on it. Optional and
  // purely informational — it drives the row's "due" chip and its urgency, never
  // which day the task appears on. Because an unfinished one-off carries over
  // each day, the chip counts down ("due Fri" → "due tomorrow" → "overdue") on
  // its own. Cleared to undefined when removed.
  dueDate?: string
  // A routine paused indefinitely, from this date (YYYY-MM-DD) forward: a break
  // taken without deleting the task or losing its streak — a season off, a trip.
  // While set, the routine isn't due on this date or any later one, so it steps
  // out of every day, count, and view; dates before it are untouched, so its
  // history and streak stand. Resuming closes the pause: its due days over the
  // paused span become rest days (skips), so the streak bridges across the break
  // rather than reading the missed days as broken. Only meaningful on a routine.
  pausedSince?: string
  // The last date (YYYY-MM-DD) a routine is due — a planned end, for the finite
  // habits a daily planner had nowhere to keep: a medication course, a 30-day
  // challenge, watering a neighbour's plants until they're back. The routine is
  // not due after this date, so it steps out of every day, count, and view once
  // it has passed, while its history and streak stand (they read only the days
  // it was due). Distinct from pausedSince (a break you resume): this is a fixed
  // end, set and cleared from the repeat menu. Only meaningful on a routine.
  repeatUntil?: string
  // Waiting on someone else: the date (YYYY-MM-DD) a task was handed off — a
  // reply, a delivery, a decision that isn't yours to make. It rides on a
  // Someday task (`someday` stays true alongside it), so every view that keeps
  // Someday tasks off a day keeps waiting ones off too; Today shows them in
  // their own section with how long they've been waiting. Read only together
  // with `someday` (see isWaiting), so a stale value left on a task that has
  // since been given a day means nothing. Cleared when the task comes back.
  waitingSince?: string
  // A counted task: done after this many check-offs in a day — "Drink water
  // x8", "Pushups 3 times". Integer 2–99. Each tap of the circle counts one;
  // the last one checks it off as usual. Absent on an ordinary task.
  countTarget?: number
  // Taps counted so far toward countTarget, below the target (reaching it
  // completes the task instead). A one-off keeps its count until it's done; a
  // routine's count belongs to `countDate` only, so it starts fresh each day.
  count?: number
  countDate?: string
  // The date (YYYY-MM-DD) a routine's checked steps belong to. A routine comes
  // back fresh each day, and so do its steps: a step checked on another date
  // reads as unchecked (see stepsOn), so a morning checklist starts clean each
  // morning. Set whenever a routine's steps change; ignored on a one-off, whose
  // steps stay checked until it's done.
  stepsDate?: string
  // Added from a calendar file (.ics): the event's id, plus which occurrence it
  // is for a repeating event — so adding the same file again skips it. Its
  // presence also marks the task as an event: it happens on its day, so if it's
  // left unchecked it stays on that day instead of carrying over (see
  // isCalendarEvent). Absent on everything typed in.
  calendarUid?: string
}

// An event added from a calendar: tied to its day, never carried over.
export function isCalendarEvent(t: Task): boolean {
  return t.calendarUid !== undefined
}

// v1: original. v2: added task notes. v3: added repeating tasks (routines).
// v4: added optional time estimates. v5: added optional time of day. v6: added
// an optional priority (star) flag. v7: added an optional subtask checklist.
// v8: added the 'days' repeat rule and an optional `repeatDays` weekday set.
// v9: added an optional `someday` flag (the Someday backlog list).
// v10: added the 'monthly' repeat rule (a new repeat value old data never used).
// v11: added an optional `skips` list (routine rest days).
// v12: added the 'interval' repeat rule and an optional `repeatEvery` count
// (every-N-days routines) — a new repeat value and field old data never used.
// v13: added an optional `dueDate` (a deadline, separate from the task's day).
// v14: added the 'yearly' repeat rule (a new repeat value old data never used).
// v15: added an optional `pausedSince` (a routine paused indefinitely).
// v16: added an optional `repeatUntil` (a routine's planned end date).
// v17: added an optional `completedAt` (a one-off's completion time of day) and
// an optional `completionTimes` map (a routine's completion time per date).
// v18: added the 'perWeek' repeat rule (N times a week, any days), which stores
// its count in `repeatEvery` and so allows a count of 1.
// v19: added an optional `repeatNth` (monthly routines on a weekday of the
// month, like "the first Monday").
// v20: added the 'after' repeat rule (N days after it was last done), which
// stores its gap in `repeatEvery`.
// v21: added an optional `waitingSince` (a Someday task waiting on someone).
// v22: added an optional `countTarget`, `count` and `countDate` (counted tasks).
// v23: added an optional `calendarUid` (events added from a calendar file).
// v24: added an optional `stepsDate` (a routine's steps reset each day). On
// loading older data, a routine's checked steps are dated today, so checks
// made before the upgrade stay put until tomorrow.
// Each version only adds optional fields (or a new repeat value old data never
// used), so older stored data is already valid under the current shape —
// loadPlanner reads v1–v24 alike.
export const PLANNER_VERSION = 24

export type PlannerData = {
  version: typeof PLANNER_VERSION
  tasks: Task[]
}

const STORAGE_KEY = 'bed-planner'
// Finished one-off tasks are kept for a year, then forgotten on load, so the
// stored list can't grow without bound. The look-back views (History's summary,
// the default History list) read a shorter recent window of it.
const COMPLETED_RETENTION_DAYS = 365
export const HISTORY_WINDOW_DAYS = 30

export function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatDate(): string {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

// A warm, time-of-day greeting. Depends on the local clock, so only call it
// on the client (after hydration) to avoid a server/client HTML mismatch.
export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 22) return 'Good evening'
  return 'Working late?'
}

function daysAgoStr(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Tomorrow's local date. A task created with this date stays out of today's
// list and quietly becomes a today task when tomorrow actually arrives.
export function tomorrowStr(): string {
  return addDaysStr(1)
}

// N days from today (local), YYYY-MM-DD. The general form behind today/tomorrow
// and any further-out scheduling. Negative N reaches into the past.
export function addDaysStr(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// The next future date (1–7 days out) that lands on the given weekday
// (0 = Sun … 6 = Sat). Naming a weekday always points ahead: "Monday" on a
// Monday means next Monday, never today.
export function nextWeekdayStr(dow: number): string {
  const delta = ((dow - new Date().getDay() + 7) % 7) || 7
  return addDaysStr(delta)
}

// The date a "this weekend" / "next weekend" phrase lands on: Saturday, the day
// the weekend opens. Unlike a bare weekday name, a weekend is a span you can
// already be inside — so "this weekend" resolves to today when it's Saturday or
// Sunday, and otherwise to the coming Saturday. "next weekend" (next = true)
// always steps a full week past this weekend's Saturday, so it stays distinct.
export function weekendStr(next = false): string {
  const dow = new Date().getDay() // 0 = Sun … 6 = Sat
  // The Saturday that opens the weekend we're in or heading toward: today if
  // it's Saturday, yesterday if it's Sunday (the same weekend), else the days
  // ahead to the coming Saturday.
  const toThisSat = dow === 0 ? -1 : 6 - dow
  // "this weekend" lands on today when it's already the weekend, otherwise the
  // coming Saturday; "next weekend" is always a week past this weekend's Saturday.
  const offset = next ? toThisSat + 7 : dow === 0 ? 0 : toThisSat
  return addDaysStr(offset)
}

// A friendly heading for a scheduled day: "Today"/"Tomorrow", a weekday name
// within the coming week ("Saturday"), or "Mon, Jul 3" further out. Parsed
// from parts so the weekday is correct in every timezone.
export function formatDayLabel(dateStr: string): string {
  if (dateStr === todayStr()) return 'Today'
  if (dateStr === tomorrowStr()) return 'Tomorrow'
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const [ty, tm, td] = todayStr().split('-').map(Number)
  const diff = Math.round((date.getTime() - new Date(ty, tm - 1, td).getTime()) / 86_400_000)
  return diff > 1 && diff < 7
    ? date.toLocaleDateString('en-US', { weekday: 'long' })
    : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

// The add box's spelling of a day: like formatDayLabel, but a weekday name
// close by also carries its date ("Friday, Dec 18"), so a phrase like "next
// Friday" shows exactly which Friday it landed on before the task is added.
export function formatDayLabelDated(dateStr: string): string {
  const label = formatDayLabel(dateStr)
  if (label.includes(' ') || label === 'Today' || label === 'Tomorrow') return label
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${label}, ${new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

// A deadline as the add box previews it: formatDue's label, with the date added
// when it reads as a bare weekday ("due Fri, Dec 18").
export function formatDueDated(dueDate: string): string {
  const due = formatDue(dueDate)
  if (!due) return `due ${formatDayLabelDated(dueDate)}`
  if (due.tone !== 'later' || /\d/.test(due.label)) return due.label
  const [y, m, d] = dueDate.split('-').map(Number)
  return `${due.label}, ${new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

// How a task's deadline reads on its row, and how much attention it deserves:
// 'overdue' once the day has passed, 'soon' on the day itself and the day
// before, 'later' beyond that. The label stays short — a relative word close in
// ("due today", "due tomorrow"), then a weekday within the week ("due Fri"),
// then a month and day further out ("due Sep 1"). Returns null for anything
// that isn't a valid date, so a stray value never throws.
export function formatDue(
  dueDate: string,
  from: string = todayStr()
): { label: string; tone: 'overdue' | 'soon' | 'later' } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null
  const [y, m, d] = dueDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return null
  const days = daysBetween(from, dueDate)
  if (days < 0) return { label: 'overdue', tone: 'overdue' }
  if (days === 0) return { label: 'due today', tone: 'soon' }
  if (days === 1) return { label: 'due tomorrow', tone: 'soon' }
  const label =
    days <= 6
      ? `due ${dt.toLocaleDateString('en-US', { weekday: 'short' })}`
      : `due ${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
  return { label, tone: 'later' }
}

// The full, spelled-out deadline for a due chip's tooltip — "Due Friday,
// September 1". Reuses formatDue's validity check by way of the same regex.
export function formatDueFull(dueDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return ''
  const [y, m, d] = dueDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return ''
  return `Due ${dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`
}

function isRepeatRule(value: unknown): value is RepeatRule {
  return (
    value === 'daily' || value === 'weekdays' || value === 'weekly' || value === 'days' ||
    value === 'monthly' || value === 'yearly' || value === 'interval' || value === 'perWeek' ||
    value === 'after'
  )
}

function isWeekdaySet(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(d => Number.isInteger(d) && d >= 0 && d <= 6)
}

// A routine's completion-time map: an object of date → minute-of-day, each a
// valid time (0–1439). A stray or malformed entry drops the whole map rather
// than risking a bad value reaching the UI, since it's only presentational.
function isCompletionTimes(value: unknown): value is Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  return Object.values(value).every(
    v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1439
  )
}

function isSubtask(value: unknown): value is Subtask {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return typeof s.id === 'string' && typeof s.text === 'string' && typeof s.done === 'boolean'
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false
  const t = value as Record<string, unknown>
  return (
    typeof t.id === 'string' &&
    typeof t.text === 'string' &&
    typeof t.done === 'boolean' &&
    typeof t.createdDate === 'string' &&
    (t.completedAt === undefined ||
      (typeof t.completedAt === 'number' && Number.isInteger(t.completedAt) && t.completedAt >= 0 && t.completedAt <= 1439)) &&
    (t.completionTimes === undefined || isCompletionTimes(t.completionTimes)) &&
    (t.note === undefined || typeof t.note === 'string') &&
    (t.repeat === undefined || isRepeatRule(t.repeat)) &&
    (t.repeatDays === undefined || isWeekdaySet(t.repeatDays)) &&
    (t.repeatEvery === undefined ||
      (typeof t.repeatEvery === 'number' && Number.isInteger(t.repeatEvery) && t.repeatEvery >= 1)) &&
    (t.repeatNth === undefined || [1, 2, 3, 4, -1].includes(t.repeatNth as number)) &&
    (t.completions === undefined ||
      (Array.isArray(t.completions) && t.completions.every(c => typeof c === 'string'))) &&
    (t.skips === undefined ||
      (Array.isArray(t.skips) && t.skips.every(s => typeof s === 'string'))) &&
    (t.estimateMin === undefined ||
      (typeof t.estimateMin === 'number' && Number.isFinite(t.estimateMin) && t.estimateMin > 0)) &&
    (t.timeMin === undefined ||
      (typeof t.timeMin === 'number' && Number.isInteger(t.timeMin) && t.timeMin >= 0 && t.timeMin <= 1439)) &&
    (t.priority === undefined || typeof t.priority === 'boolean') &&
    (t.subtasks === undefined || (Array.isArray(t.subtasks) && t.subtasks.every(isSubtask))) &&
    (t.someday === undefined || typeof t.someday === 'boolean') &&
    (t.dueDate === undefined || typeof t.dueDate === 'string') &&
    (t.pausedSince === undefined || typeof t.pausedSince === 'string') &&
    (t.repeatUntil === undefined || typeof t.repeatUntil === 'string') &&
    (t.waitingSince === undefined || typeof t.waitingSince === 'string') &&
    (t.countTarget === undefined ||
      (typeof t.countTarget === 'number' && Number.isInteger(t.countTarget) && t.countTarget >= 2 && t.countTarget <= 99)) &&
    (t.count === undefined || (typeof t.count === 'number' && Number.isInteger(t.count) && t.count >= 0)) &&
    (t.countDate === undefined || typeof t.countDate === 'string') &&
    (t.stepsDate === undefined || typeof t.stepsDate === 'string') &&
    (t.calendarUid === undefined || typeof t.calendarUid === 'string')
  )
}

// A compact, human duration: "45m", "1h", "1h 30m". Used by the estimate pill,
// the quick-add preview, and the day's time summary.
export function formatDuration(min: number): string {
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

// Minutes since local midnight, right now. Reads the wall clock, so it's
// client-only — call it after hydration to keep server and client HTML in sync.
export function currentMin(): number {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

// A quick "later" slot for snoozing a task you can't get to now: it names a
// relative day and the time of day the task lands on. `day` is resolved against
// the real calendar by the caller (which owns today/tomorrow), so this stays a
// pure function of the clock and needs no Date.
export type SnoozeOption = { key: string; label: string; day: 'today' | 'tomorrow'; timeMin: number }

// Sensible "push it to later" targets given the time of day right now
// (`nowMin`, minutes since local midnight). "In an hour" is relative; the rest
// are fixed slots. Only options still comfortably ahead of now are returned —
// "this afternoon" drops once it's the afternoon, "this evening" once it's
// evening — so the list never offers a time that's already passed. "Tomorrow
// morning" is always last, as the catch-all when nothing fits today. The caller
// gates the whole action to today's unfinished, non-repeating tasks, so this
// only ever runs when a same-day defer makes sense. With `late`, for a task
// whose time has already passed, "Now" leads the list: the next five-minute
// mark, so a slipped task can start over from the current time.
export function snoozeOptions(nowMin: number, late = false): SnoozeOption[] {
  const AFTERNOON = 14 * 60 // 2:00 PM
  const EVENING = 18 * 60 // 6:00 PM
  const TOMORROW_MORNING = 9 * 60 // 9:00 AM
  const out: SnoozeOption[] = []
  const now = Math.ceil(nowMin / 5) * 5
  if (late && now <= 23 * 60 + 55) out.push({ key: 'now', label: 'Now', day: 'today', timeMin: now })
  // Round "in an hour" to the next quarter-hour so it lands on a tidy time, and
  // only offer it while it still falls today with a little of the evening left.
  const inHour = Math.ceil((nowMin + 60) / 15) * 15
  if (inHour <= 22 * 60 + 30) out.push({ key: 'hour', label: 'In an hour', day: 'today', timeMin: inHour })
  if (nowMin < AFTERNOON - 30) out.push({ key: 'afternoon', label: 'This afternoon', day: 'today', timeMin: AFTERNOON })
  if (nowMin < EVENING - 30) out.push({ key: 'evening', label: 'This evening', day: 'today', timeMin: EVENING })
  out.push({ key: 'tomorrow', label: 'Tomorrow morning', day: 'tomorrow', timeMin: TOMORROW_MORNING })
  return out
}

// How far ahead a time is, as a short phrase: "in 25m", "in 1h", "in 2h 30m".
// Only the future is described; callers gate on a positive delta. Used by the
// live agenda to label the next timed task that's coming up.
export function formatStartsIn(deltaMin: number): string {
  if (deltaMin < 60) return `in ${deltaMin}m`
  const h = Math.floor(deltaMin / 60)
  const m = deltaMin % 60
  return m === 0 ? `in ${h}h` : `in ${h}h ${m}m`
}

// How far past a time is, as a short phrase: "5m late", "1h late", "2h 30m late".
// The mirror of formatStartsIn — callers gate on a positive delta — used by the
// live agenda to flag a timed task whose moment has slipped by unfinished.
export function formatOverdue(deltaMin: number): string {
  if (deltaMin < 60) return `${deltaMin}m late`
  const h = Math.floor(deltaMin / 60)
  const m = deltaMin % 60
  return m === 0 ? `${h}h late` : `${h}h ${m}m late`
}

// How much of a block is left, as a short phrase: "40m left", "1h left",
// "1h 30m left". Used to mark the timed block you're currently inside — the
// stretch between "in 25m" (not started) and "25m late" (its end has passed) —
// so a task in progress reads as happening now, not overdue. Callers gate on a
// positive delta (the block hasn't ended yet).
export function formatTimeLeft(deltaMin: number): string {
  if (deltaMin < 60) return `${deltaMin}m left`
  const h = Math.floor(deltaMin / 60)
  const m = deltaMin % 60
  return m === 0 ? `${h}h left` : `${h}h ${m}m left`
}

// A time of day from minutes-since-midnight. On the 12-hour clock (the default):
// "9 AM", "9:30 AM", "12 PM", "2:30 PM". On the 24-hour clock (hour12 = false):
// "09:00", "14:30", "00:00". Used by the agenda time pill and the quick-add
// preview; the clock preference lives in lib/timeformat and is threaded in by
// callers (default 12-hour keeps every un-threaded caller unchanged).
export function formatTime(min: number, hour12 = true): string {
  const h24 = Math.floor(min / 60)
  const m = min % 60
  if (!hour12) return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  const period = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, '0')} ${period}`
}

// A time-of-day block from a start and a duration: "9 – 11 AM", "9:30 – 10:30 AM",
// "11 AM – 1 PM". The meridiem is shared when both ends fall in the same half of
// the day, so the window reads as one span. Used on a timed task that also
// carries an estimate, so its row reads as a block rather than just a start. A
// block that would run to or past midnight falls back to just the start time.
export function formatTimeRange(startMin: number, durationMin: number, hour12 = true): string {
  const endMin = startMin + durationMin
  if (endMin >= 1440) return formatTime(startMin, hour12)
  const startStr = formatTime(startMin, hour12)
  const endStr = formatTime(endMin, hour12)
  // The shared-meridiem trim ("9 – 11 AM") is a 12-hour nicety; a 24-hour block
  // just reads "09:00 – 11:00" with both ends written in full.
  if (!hour12) return `${startStr} – ${endStr}`
  const samePeriod = startMin < 720 === endMin < 720
  const start = samePeriod ? startStr.replace(/\s[AP]M$/, '') : startStr
  return `${start} – ${endStr}`
}

// Roughly when the day's remaining work wraps up, read against the clock.
// Timed tasks still ahead (or under way) are fixed blocks: they hold their
// place on the clock and run their estimate's length, so a 6 PM gym hour keeps
// the day open until 7 PM. Everything else with an estimate — untimed tasks,
// and timed ones whose time has already slipped by — is flexible work, poured
// into the free time from now onward, around those blocks. Returns minutes
// since midnight (it can pass 1440), or null when there's nothing left to do.
export function projectFinish(
  nowMin: number,
  items: { done: boolean; timeMin?: number; estimateMin?: number }[]
): number | null {
  let flex = 0
  const blocks: { start: number; end: number }[] = []
  for (const t of items) {
    if (t.done) continue
    const est = t.estimateMin ?? 0
    if (t.timeMin !== undefined && t.timeMin + est > nowMin) {
      blocks.push({ start: Math.max(t.timeMin, nowMin), end: t.timeMin + est })
    } else {
      flex += est
    }
  }
  if (flex === 0 && blocks.length === 0) return null
  blocks.sort((a, b) => a.start - b.start)
  let cursor = nowMin
  for (const b of blocks) {
    if (flex > 0 && b.start > cursor) {
      const fill = Math.min(flex, b.start - cursor)
      flex -= fill
      cursor += fill
    }
    cursor = Math.max(cursor, b.end)
  }
  return cursor + flex
}

// Which of a day's timed tasks collide with one another — a quiet check against
// double-booking. Each task holds a span: a block runs its estimate's length; a
// bare time is a moment, widened to a single minute so two things at the same
// time still register as a clash while back-to-back blocks (9–11, then 11–12)
// don't. Two spans conflict when they actually overlap (touching ends don't).
// Returns, for each conflicting task id, the ids of everything it overlaps —
// callers turn that into the heads-up shown on the row. Order-independent, and
// callers pass only the tasks they want compared (today's still-to-do agenda).
export function timeBlockConflicts(
  items: { id: string; timeMin: number; estimateMin?: number }[]
): Map<string, string[]> {
  const spans = items.map(t => ({ id: t.id, start: t.timeMin, end: t.timeMin + Math.max(t.estimateMin ?? 0, 1) }))
  const out = new Map<string, string[]>()
  const link = (a: string, b: string) => {
    const list = out.get(a)
    if (list) list.push(b)
    else out.set(a, [b])
  }
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i], b = spans[j]
      if (a.start < b.end && b.start < a.end) {
        link(a.id, b.id)
        link(b.id, a.id)
      }
    }
  }
  return out
}

// For a day that's running behind: shift the rest of today's timed plan later
// so the earliest late task starts now (rounded up to the next 5 minutes) and
// everything after it keeps its spacing. "Late" matches the row's late chip — a
// block whose end has passed, or a bare time that has passed. Only unfinished
// one-offs move; a routine's time is its standing time for every day, so it
// stays put, and a block you're inside right now is left running. A task the
// shift would push past midnight stays where it is and is counted in `skipped`.
// Returns null when nothing is late. Pure: callers pass today's unfinished
// tasks and the minute of day.
export type CatchUpShift = { delta: number; ids: string[]; skipped: number }
export function catchUpShift(active: Task[], nowMin: number): CatchUpShift | null {
  const timed = active.filter(t => !t.repeat && !t.done && t.timeMin != null)
  const isLate = (t: Task) => (t.estimateMin ? t.timeMin! + t.estimateMin <= nowMin : t.timeMin! < nowMin)
  const late = timed.filter(isLate)
  if (late.length === 0) return null
  const anchor = Math.min(...late.map(t => t.timeMin!))
  const start = Math.ceil(nowMin / 5) * 5
  const delta = start - anchor
  const inBlock = (t: Task) => !!t.estimateMin && t.timeMin! <= nowMin && nowMin < t.timeMin! + t.estimateMin
  const ids: string[] = []
  let skipped = 0
  for (const t of timed) {
    if (t.timeMin! < anchor || inBlock(t)) continue
    if (t.timeMin! + delta > 1439) skipped++
    else ids.push(t.id)
  }
  return ids.length > 0 ? { delta, ids, skipped } : null
}

// Give today's untimed one-off tasks a start time in the day's free time. Each
// takes its estimate's length (FIT_DEFAULT_MIN when it has none, which is then
// stored as its estimate so it shows as a block). Timed tasks that haven't ended
// — routines and events included — are kept where they are; a bare time holds
// FIT_BARE_MIN. Tasks are placed in the order given (the list's order: starred
// first), each into the earliest gap from now (rounded up to 5 minutes) that
// holds it before `endMin`, so a short task can still use a gap a longer one
// before it couldn't. Starts land on 5-minute marks. Tasks that don't fit stay
// untimed and are counted in `left`. Pure: callers pass today's unfinished tasks.
export const FIT_DEFAULT_MIN = 30
const FIT_BARE_MIN = 15
export type DayFit = { placed: { id: string; timeMin: number; estimateMin: number }[]; left: number }
export function fitIntoDay(active: Task[], nowMin: number, endMin: number): DayFit {
  const busy = active
    .filter(t => !t.done && t.timeMin != null)
    .map(t => ({ start: t.timeMin!, end: t.timeMin! + Math.max(t.estimateMin ?? 0, FIT_BARE_MIN) }))
    .filter(b => b.end > nowMin)
  const start = Math.ceil(nowMin / 5) * 5
  const placed: DayFit['placed'] = []
  let left = 0
  for (const t of active) {
    if (t.done || t.repeat || t.timeMin != null || isCalendarEvent(t)) continue
    const len = t.estimateMin || FIT_DEFAULT_MIN
    busy.sort((a, b) => a.start - b.start)
    let at = start
    for (const b of busy) {
      if (at + len <= b.start) break
      if (b.end > at) at = Math.ceil(b.end / 5) * 5
    }
    if (at + len > endMin || at + len > 1440) {
      left++
      continue
    }
    placed.push({ id: t.id, timeMin: at, estimateMin: len })
    busy.push({ start: at, end: at + len })
  }
  return { placed, left }
}

// Day-of-week (0 = Sunday … 6 = Saturday) for a YYYY-MM-DD string, parsed from
// parts so it's correct in every timezone (new Date('2026-06-14') is UTC).
export function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

// Whole calendar days between two YYYY-MM-DD strings (to − from). Built from
// parts and rounded, so a daylight-saving hour never throws the count off by a
// day. Used to place an every-N-days routine relative to the day it began.
function daysBetween(fromStr: string, toStr: string): number {
  const [fy, fm, fd] = fromStr.split('-').map(Number)
  const [ty, tm, td] = toStr.split('-').map(Number)
  return Math.round((new Date(ty, tm - 1, td).getTime() - new Date(fy, fm - 1, fd).getTime()) / 86_400_000)
}

// Whether a repeating task is scheduled to appear on the given date. A routine
// never shows before the day it was created; after that it follows its cadence.
export function isDueOn(task: Task, dateStr: string): boolean {
  if (!task.repeat) return false
  // A paused routine isn't due on the pause date or any day after it, so it
  // steps out of every list, count, and view until it's resumed. Days before
  // the pause are untouched — its history and streak stand.
  if (task.pausedSince && dateStr >= task.pausedSince) return false
  // A routine with a planned end isn't due after that date — it steps out of
  // every list, count, and view once its last due day has passed. The end date
  // itself is inclusive (still due), and earlier days are untouched, so its
  // history and streak stand.
  if (task.repeatUntil && dateStr > task.repeatUntil) return false
  if (dateStr < task.createdDate) return false
  if (task.repeat === 'daily') return true
  // monthly: recurs on the same day-of-month it was created on. Months shorter
  // than that day (a 31st routine in February) fall to the month's last day, so
  // it still fires once every month rather than skipping the short ones.
  if (task.repeat === 'monthly') {
    // On a weekday of the month ("the first Monday"): the weekday its start date
    // falls on, in the chosen week of each month.
    if (task.repeatNth != null) return isNthWeekday(dateStr, weekdayOf(task.createdDate), task.repeatNth)
    const anchorDay = Number(task.createdDate.split('-')[2])
    const [y, m, d] = dateStr.split('-').map(Number)
    const lastDay = new Date(y, m, 0).getDate()
    return d === Math.min(anchorDay, lastDay)
  }
  // yearly: recurs on the same month-and-day it was created on. A Feb 29 anchor
  // has no match in a non-leap year, so it clamps to that month's last day
  // (Feb 28), firing once every year rather than skipping the common years.
  if (task.repeat === 'yearly') {
    const [, am, ad] = task.createdDate.split('-').map(Number)
    const [y, m, d] = dateStr.split('-').map(Number)
    if (m !== am) return false
    const lastDay = new Date(y, m, 0).getDate()
    return d === Math.min(ad, lastDay)
  }
  // interval: recurs every N days counting from the day it was created, so the
  // create day itself is day 0 (due), then every Nth day after.
  if (task.repeat === 'interval') {
    const every = Math.max(2, task.repeatEvery ?? 2)
    return daysBetween(task.createdDate, dateStr) % every === 0
  }
  // perWeek: N times a week, on any days. A day it was done on is due; any other
  // day from today on is due while that week (Sunday to Saturday) still falls
  // short of its count, and drops out once the count is met. A past day it
  // wasn't done on is never due — no single day was owed — so it never reads as
  // missed; the week as a whole is what counts (see perWeekStreaks).
  if (task.repeat === 'perWeek') {
    const done = task.completions ?? []
    if (done.includes(dateStr)) return true
    if (dateStr < todayStr()) return false
    return weekCompletions(task, dateStr) < perWeekTarget(task)
  }
  // after: N days after it was last done. A day it was done on is due. Today is
  // due once that day has come — and stays due until it's done, like a one-off
  // carried over. A later day is due only if it's the next due date. A past day
  // it wasn't done on is never due, so a late one never reads as missed.
  if (task.repeat === 'after') {
    if ((task.completions ?? []).includes(dateStr)) return true
    const today = todayStr()
    if (dateStr < today) return false
    const next = afterDoneNext(task, dateStr)
    return dateStr === today ? next <= today : next > today && dateStr === next
  }
  const dow = weekdayOf(dateStr)
  if (task.repeat === 'weekdays') return dow >= 1 && dow <= 5
  // days: recurs on each chosen weekday (0 = Sun … 6 = Sat).
  if (task.repeat === 'days') return (task.repeatDays ?? []).includes(dow)
  // weekly: recurs on the same weekday it was created on.
  return weekdayOf(task.createdDate) === dow
}

// The first day (Sunday or Monday, by the week-start preference) of the week
// containing a date — the same week the weekly review uses.
function weekStartStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() - ((dt.getDay() - weekStartsOn() + 7) % 7))
  return fmtDate(dt)
}

// An 'after' routine's gap in days, clamped to its 1–365 range.
export function afterDoneGap(task: Task): number {
  return Math.min(365, Math.max(1, Math.round(task.repeatEvery ?? 7)))
}

// The last day an 'after' routine was done (or rested) before a date — the day
// its clock restarted. Undefined when it hasn't been done yet.
export function afterDoneLast(task: Task, before: string = addDays(todayStr(), 1)): string | undefined {
  let last: string | undefined
  for (const d of [...(task.completions ?? []), ...(task.skips ?? [])]) {
    if (d < before && (!last || d > last)) last = d
  }
  return last
}

// The date an 'after' routine is next due, counting from its last completion or
// rest day before `before`: that day plus its gap. Before it's ever been done,
// it's due from the day it starts.
export function afterDoneNext(task: Task, before: string = addDays(todayStr(), 1)): string {
  const last = afterDoneLast(task, before)
  if (!last) return task.createdDate
  const next = addDays(last, afterDoneGap(task))
  return next < task.createdDate ? task.createdDate : next
}

// A short label for an 'after' routine's gap: "1 day after done", "3 days after
// done", "2 weeks after done". Shared by the task row, the repeat menu, and
// every view.
export function formatAfterDone(n: number): string {
  const days = Math.min(365, Math.max(1, Math.round(n)))
  if (days === 365) return '1 year after done'
  if (days >= 7 && days % 7 === 0) {
    const weeks = days / 7
    return weeks === 1 ? '1 week after done' : `${weeks} weeks after done`
  }
  return days === 1 ? '1 day after done' : `${days} days after done`
}

// Where an 'after' routine stands, for its row: "again Friday" once it's done
// today, otherwise how long since it was last done ("last done 9 days ago").
// Empty before it's ever been done.
export function afterDoneStatus(task: Task, today: string = todayStr()): string {
  if (task.repeat !== 'after') return ''
  if ((task.completions ?? []).includes(today)) {
    const next = addDays(today, afterDoneGap(task))
    return `again ${formatDayLabel(next).replace(/^Tomorrow$/, 'tomorrow')}`
  }
  const last = (task.completions ?? []).filter(d => d < today).sort().pop()
  if (!last) return ''
  const ago = daysBetween(last, today)
  if (ago === 1) return 'last done yesterday'
  if (ago < 14) return `last done ${ago} days ago`
  const [y, m, d] = last.split('-').map(Number)
  const sameYear = y === Number(today.slice(0, 4))
  return `last done ${new Date(y, m - 1, d).toLocaleDateString('en-US', sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })}`
}

// An 'after' routine's runs of completions made on schedule: each one counts if
// it came within its gap of the one before (or of a rest day in between); a
// later one starts a new run. The current run ends once today passes the due
// date without it being done.
function afterDoneStreaks(task: Task, today: string): { current: number; best: number } {
  const gap = afterDoneGap(task)
  const done = [...new Set(task.completions ?? [])].filter(d => d <= today).sort()
  const skips = [...new Set(task.skips ?? [])].sort()
  let run = 0
  let best = 0
  let prev: string | undefined
  for (const d of done) {
    // A rest day between two completions restarts the clock, like a completion.
    const anchor = skips.filter(s => s < d && (!prev || s > prev)).pop() ?? prev
    run = anchor && daysBetween(anchor, d) <= gap ? run + 1 : 1
    if (run > best) best = run
    prev = d
  }
  const current = run > 0 && afterDoneNext(task, addDays(today, 1)) < today ? 0 : run
  return { current, best }
}

// A perWeek routine's weekly count, clamped to its 1–6 range.
export function perWeekTarget(task: Task): number {
  return Math.min(6, Math.max(1, Math.round(task.repeatEvery ?? 3)))
}

// How many times a routine was completed in the week (as the week-start
// preference lays it out) that contains the given date.
export function weekCompletions(task: Task, dateStr: string): number {
  const start = weekStartStr(dateStr)
  const end = addDays(start, 6)
  return (task.completions ?? []).filter(c => c >= start && c <= end).length
}

// A short label for a perWeek routine's count: "Once a week", "Twice a week",
// "3 times a week". Shared by the task row, the repeat menu, and every view.
export function formatTimesPerWeek(n: number): string {
  const times = Math.min(6, Math.max(1, Math.round(n)))
  return times === 1 ? 'Once a week' : times === 2 ? 'Twice a week' : `${times} times a week`
}

// The unit a routine's streak counts in: a perWeek routine counts weeks that met
// their count, the fixed cadences count their own period.
export function streakUnitOf(task: Task): string {
  return task.repeat === 'yearly'
    ? 'year'
    : task.repeat === 'monthly'
      ? 'month'
      : task.repeat === 'weekly' || task.repeat === 'perWeek'
        ? 'week'
        : task.repeat === 'after'
          ? 'time'
          : 'day'
}

// A YYYY-MM-DD string shifted by n days.
function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + n)
  return fmtDate(dt)
}

// A perWeek routine's current and best runs of weeks that met their count. A
// week is met when it holds at least the count's completions. A week that
// couldn't have been met — too few days left after the routine began, or after
// its rest days and pauses are set aside — is neutral: it bridges a run without
// adding to it. The current week is a grace week while it's still short.
function perWeekStreaks(task: Task, today: string): { current: number; best: number } {
  const target = perWeekTarget(task)
  const skips = new Set(task.skips ?? [])
  const thisWeek = weekStartStr(today)
  const states: ('met' | 'neutral' | 'missed')[] = [] // oldest first
  for (let start = weekStartStr(task.createdDate); start <= thisWeek; start = addDays(start, 7)) {
    if (weekCompletions(task, start) >= target) { states.push('met'); continue }
    if (start === thisWeek) { states.push('neutral'); continue }
    let open = 0
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i)
      if (date < task.createdDate || skips.has(date)) continue
      if (task.pausedSince && date >= task.pausedSince) continue
      if (task.repeatUntil && date > task.repeatUntil) continue
      open++
    }
    states.push(open < target ? 'neutral' : 'missed')
  }
  let best = 0
  let run = 0
  for (const s of states) {
    if (s === 'met') best = Math.max(best, ++run)
    else if (s === 'missed') run = 0
  }
  return { current: run, best }
}

// Whether a repeating task has been completed on the given date.
export function isCompletedOn(task: Task, dateStr: string): boolean {
  return !!task.repeat && (task.completions ?? []).includes(dateStr)
}

// A task checked off (or un-checked) today, at minute `now`. A routine records
// completion per day, so it returns fresh tomorrow; the time of day it was
// finished rides alongside in completionTimes, keyed by today, and drops out
// again when the completion is undone. A one-off records the minute it was
// checked off, cleared when unchecked. Shared by Today and the Week view so both
// write the same shape.
// Whether a task is waiting on someone else: a one-off in Someday with the date
// it was handed off. Both must hold — see `waitingSince` on Task.
export function isWaiting(t: Task): boolean {
  return !t.repeat && !!t.someday && !!t.waitingSince
}

// How long a task has been waiting, for its row: "since today", "1 day",
// "12 days". `stale` marks a week or more, when a nudge is usually due.
export function formatWaiting(since: string, today: string): { label: string; stale: boolean } {
  const days = Math.max(0, Math.round((new Date(today + 'T00:00').getTime() - new Date(since + 'T00:00').getTime()) / 86400000))
  const label = days === 0 ? 'waiting since today' : `waiting ${days} ${days === 1 ? 'day' : 'days'}`
  return { label, stale: days >= 7 }
}

// A line typed as "Waiting on Sam for the contract" (or "waiting for …")
// captures a waiting task. Returns the title without the lead-in, capitalized,
// or null when the line doesn't start that way or nothing would be left.
const WAITING_RE = /^waiting\s+(?:on|for)\s+/i
export function readWaiting(text: string): string | null {
  const m = text.match(WAITING_RE)
  if (!m) return null
  const rest = text.slice(m[0].length).trim()
  if (!rest) return null
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

export function toggledToday(t: Task, today: string, now: number): Task {
  // A counted task checked off is full; un-checked, it steps back one count,
  // the way undoing the last tap would.
  if (t.countTarget) {
    const wasDone = t.repeat ? (t.completions ?? []).includes(today) : t.done
    t = wasDone
      ? { ...t, count: t.countTarget - 1, countDate: today }
      : { ...t, count: undefined, countDate: undefined }
  }
  if (t.repeat) {
    const done = (t.completions ?? []).includes(today)
    const completions = done
      ? (t.completions ?? []).filter(c => c !== today)
      : [...(t.completions ?? []), today]
    const times = { ...(t.completionTimes ?? {}) }
    if (done) delete times[today]
    else times[today] = now
    return { ...t, completions, completionTimes: Object.keys(times).length ? times : undefined }
  }
  return { ...t, done: !t.done, completedDate: t.done ? undefined : today, completedAt: t.done ? undefined : now }
}

// How many of a counted task's check-offs are done on `date`: the full target
// once it's completed that day, otherwise the taps counted so far. A routine's
// count only holds for the day it was made; a one-off's carries over with it.
export function countProgress(t: Task, date: string): number {
  if (!t.countTarget) return 0
  const done = t.repeat ? (t.completions ?? []).includes(date) : t.done
  if (done) return t.countTarget
  if (!t.count || (t.repeat && t.countDate !== date)) return 0
  return Math.min(t.count, t.countTarget - 1)
}

// A tap on a task's circle: a counted task not yet done counts one more, and
// the tap that reaches its target checks it off. Every other tap toggles, the
// same as toggledToday.
export function tappedToday(t: Task, today: string, now: number): Task {
  if (!t.countTarget) return toggledToday(t, today, now)
  const done = t.repeat ? (t.completions ?? []).includes(today) : t.done
  if (done) return toggledToday(t, today, now)
  const next = countProgress(t, today) + 1
  if (next >= t.countTarget) return toggledToday(t, today, now)
  return { ...t, count: next, countDate: today }
}

// Take one count back from a counted task that isn't done yet (a stray tap).
export function countedBack(t: Task, today: string): Task {
  const n = countProgress(t, today)
  const done = t.repeat ? (t.completions ?? []).includes(today) : t.done
  if (!t.countTarget || done || n <= 0) return t
  return n === 1 ? { ...t, count: undefined, countDate: undefined } : { ...t, count: n - 1, countDate: today }
}

// The local time of day (minutes since midnight) a task was completed on a given
// date, or null when none was recorded. A routine reads its per-date map; a
// one-off reads its single completedAt, but only for the day it was finished, so
// the same field never leaks onto another date. Purely a record for the look-back
// — tasks finished before completion times were tracked simply return null.
export function completionMinuteOn(task: Task, dateStr: string): number | null {
  if (task.repeat) {
    const min = task.completionTimes?.[dateStr]
    return typeof min === 'number' ? min : null
  }
  return task.completedDate === dateStr && typeof task.completedAt === 'number' ? task.completedAt : null
}

// Whether a repeating task was taken as a rest day (skipped) on the given date.
// A skipped due day is held out of that day's list and treated as neither done
// nor missed — it bridges the streak instead of breaking it.
export function isSkippedOn(task: Task, dateStr: string): boolean {
  return !!task.repeat && (task.skips ?? []).includes(dateStr)
}

// Whether a repeating task is paused on the given date — set to a break and this
// date falls on or after it. A paused routine steps out of that day entirely
// (isDueOn already returns false for it); this is the direct check, for a view
// that wants to name the paused state rather than just treat the day as empty.
export function isPausedOn(task: Task, dateStr: string): boolean {
  return !!task.repeat && !!task.pausedSince && dateStr >= task.pausedSince
}

// A short label for a routine's planned end date: "until Sep 30" while it's
// still running (or on the end day itself), "ended Sep 30" once it has passed.
// Empty for a one-off or a routine with no end set, and for a malformed date, so
// a stray value never shows or throws.
export function formatRepeatUntil(task: Task, from: string = todayStr()): string {
  if (!task.repeat || !task.repeatUntil) return ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(task.repeatUntil)) return ''
  const [y, m, d] = task.repeatUntil.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return ''
  const when = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return task.repeatUntil < from ? `ended ${when}` : `until ${when}`
}

// The full, spelled-out end date for a routine's tooltip — "Ends Friday,
// September 30" (or "Ended …" once past). Empty when there's no end to name.
export function formatRepeatUntilFull(task: Task, from: string = todayStr()): string {
  if (!task.repeat || !task.repeatUntil) return ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(task.repeatUntil)) return ''
  const [y, m, d] = task.repeatUntil.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return ''
  const when = dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  return task.repeatUntil < from ? `Ended ${when}` : `Ends ${when}`
}

// Short weekday names, keyed by day-of-week (0 = Sun … 6 = Sat).
export const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// A short label for a 'days' routine's weekday set: "Every day", "Weekdays" or
// "Weekends" when the set matches one, otherwise an abbreviated list like
// "Mon Wed Fri". Input order and duplicates don't matter.
export function formatRepeatDays(days: number[]): string {
  const set = [...new Set(days)].filter(d => d >= 0 && d <= 6).sort((a, b) => a - b)
  if (set.length === 0) return 'No days'
  if (set.length === 7) return 'Every day'
  const key = set.join(',')
  if (key === '1,2,3,4,5') return 'Weekdays'
  if (key === '0,6') return 'Weekends'
  return set.map(d => WEEKDAY_ABBR[d]).join(' ')
}

// A short label for an 'interval' routine's cadence: "Every other day" for a
// two-day gap, "Every 3 days" beyond that. A gap of whole weeks (14 days or
// more) reads in weeks, naming the weekday it falls on when the routine's start
// date is given: "Every other Fri", "Every 3 weeks on Tue". The shared wording
// for the task row, the repeat menu, the routines page, and search.
export function formatInterval(every: number, anchor?: string): string {
  const n = Math.max(2, Math.round(every))
  if (n >= 14 && n % 7 === 0) {
    const weeks = n / 7
    const day = anchor && /^\d{4}-\d{2}-\d{2}$/.test(anchor) ? WEEKDAY_ABBR[weekdayOf(anchor)] : ''
    if (weeks === 2) return day ? `Every other ${day}` : 'Every other week'
    return day ? `Every ${weeks} weeks on ${day}` : `Every ${weeks} weeks`
  }
  return n === 2 ? 'Every other day' : `Every ${n} days`
}

// The day a routine read from the add box starts on. Most start on the day
// they're added (`from`); one that names a weekday for a weeks-apart cadence
// ("every other Friday") starts on the first such weekday on or after it, so
// its every-two-weeks count lands on that weekday.
export function routineStart(parsed: { repeatWeekday?: number; repeatNth?: number; date?: string }, from: string): string {
  // A day typed with it ("monthly on the 1st", "weekly Friday") is where it starts.
  if (parsed.repeatWeekday == null) return parsed.date ?? from
  // A weekday of the month ("first Monday") starts on the next date that is one.
  if (parsed.repeatNth != null) {
    for (let date = from, i = 0; i < 400; date = addDays(date, 1), i++) {
      if (isNthWeekday(date, parsed.repeatWeekday, parsed.repeatNth)) return date
    }
    return from
  }
  return addDays(from, (parsed.repeatWeekday - weekdayOf(from) + 7) % 7)
}

// Whether a date is the nth (1–4) or last (-1) of a given weekday in its month.
export function isNthWeekday(dateStr: string, weekday: number, nth: number): boolean {
  if (weekdayOf(dateStr) !== weekday) return false
  const [y, m, d] = dateStr.split('-').map(Number)
  if (nth === -1) return d + 7 > new Date(y, m, 0).getDate()
  return Math.ceil(d / 7) === nth
}

// Which week of its month a date falls in, as a monthly routine would name it:
// 1–4, or -1 for a date in the month's last seven days past the fourth week.
export function nthOfMonth(dateStr: string): number {
  const n = Math.ceil(Number(dateStr.split('-')[2]) / 7)
  return n > 4 ? -1 : n
}

const NTH_SHORT: Record<string, string> = { '1': '1st', '2': '2nd', '3': '3rd', '4': '4th', '-1': 'last' }
const NTH_LONG: Record<string, string> = { '1': 'first', '2': 'second', '3': 'third', '4': 'fourth', '-1': 'last' }

// A short label for a monthly-by-weekday cadence: "Monthly on 1st Mon",
// "Monthly on last Fri".
export function formatMonthlyNth(nth: number, weekday: number): string {
  return `Monthly on ${NTH_SHORT[String(nth)] ?? `${nth}th`} ${WEEKDAY_ABBR[weekday]}`
}

// A monthly routine's short label: "Monthly", or "Monthly on 1st Mon" for one
// tied to a weekday of the month. Shared by the task row, search, and every view.
export function monthlyLabel(task: Task): string {
  if (task.repeat !== 'monthly' || task.repeatNth == null) return 'Monthly'
  return formatMonthlyNth(task.repeatNth, weekdayOf(task.createdDate))
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// An ordinal day-of-month: "1st", "2nd", "3rd", "21st", "31st". Used to name the
// day a monthly routine recurs on, in its tooltip and the History streak line.
export function ordinalDay(n: number): string {
  const rem100 = n % 100
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1: return `${n}st`
    case 2: return `${n}nd`
    case 3: return `${n}rd`
    default: return `${n}th`
  }
}

// The day-of-month a monthly routine recurs on, read from the date it was
// anchored to: "the 15th". Empty for any non-monthly task.
export function monthlyDayLabel(task: Task): string {
  if (task.repeat !== 'monthly') return ''
  if (task.repeatNth != null) {
    return `the ${NTH_LONG[String(task.repeatNth)] ?? ''} ${WEEKDAY_FULL_NAMES[weekdayOf(task.createdDate)]}`
  }
  return `the ${ordinalDay(Number(task.createdDate.split('-')[2]))}`
}

// The month-and-day a yearly routine recurs on, read from the date it was
// anchored to: "February 14". Empty for any non-yearly task.
export function yearlyDateLabel(task: Task): string {
  if (task.repeat !== 'yearly') return ''
  const [y, m, d] = task.createdDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

// A routine's current streak: how many of its due days in a row have been
// completed, counting back from today. The streak follows the task's own
// cadence — a weekend never breaks a weekday streak, and a weekly routine
// counts weeks — and today is a grace day: not-yet-done doesn't break the
// run while the day is still in progress, but completing it counts. A rest day
// (a skipped due day) is neutral: it neither adds to the run nor ends it, so a
// deliberate day off keeps the streak alive.
export function routineStreak(task: Task, today: string = todayStr()): number {
  if (!task.repeat) return 0
  if (task.repeat === 'perWeek') return perWeekStreaks(task, today).current
  if (task.repeat === 'after') return afterDoneStreaks(task, today).current
  const done = new Set(task.completions ?? [])
  if (done.size === 0) return 0
  const skips = new Set(task.skips ?? [])
  const [y, m, d] = today.split('-').map(Number)
  const cursor = new Date(y, m - 1, d)
  let streak = 0
  // Scan back until we've counted every completion there could be, or run out
  // of history. A skipped due day bridges the gap, so the bound is on completed
  // days seen (streak), not calendar days visited.
  for (let isToday = true; streak < done.size; isToday = false) {
    const date = fmtDate(cursor)
    if (date < task.createdDate) break
    if (isDueOn(task, date)) {
      if (skips.has(date)) { /* rest day — bridge the run */ }
      else if (done.has(date)) streak++
      else if (!isToday) break
    }
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

// A routine's longest-ever run of completed due days, by the same cadence
// rules as routineStreak. An unfinished today never ends a run early, and a
// rest day (a skipped due day) is neutral — it bridges a run rather than
// ending it, matching how the current streak counts.
export function bestRoutineStreak(task: Task, today: string = todayStr()): number {
  if (!task.repeat) return 0
  if (task.repeat === 'perWeek') return perWeekStreaks(task, today).best
  if (task.repeat === 'after') return afterDoneStreaks(task, today).best
  const done = new Set(task.completions ?? [])
  if (done.size === 0) return 0
  const skips = new Set(task.skips ?? [])
  const first = [...done].sort()[0]
  const [y, m, d] = first.split('-').map(Number)
  const cursor = new Date(y, m - 1, d)
  let best = 0
  let run = 0
  for (;;) {
    const date = fmtDate(cursor)
    if (date > today) break
    if (isDueOn(task, date)) {
      if (skips.has(date)) {
        // Rest day — carry the run across without adding to it.
      } else if (done.has(date)) {
        run++
        if (run > best) best = run
      } else if (date !== today) {
        run = 0
      }
    }
    cursor.setDate(cursor.getDate() + 1)
  }
  return best
}

// User data lives here. Future shape changes must bump `version` and migrate
// old data in this function — never discard what a user has saved.
// Old enough to forget on load: a one-off finished before `cutoff`, or a
// calendar event left unchecked on a day before it (events stay on their own
// day instead of carrying over, so an old one would otherwise sit unseen).
function agedOut(t: Task, cutoff: string): boolean {
  if (t.repeat) return false
  if (t.done) return (t.completedDate ?? t.createdDate) < cutoff
  return isCalendarEvent(t) && t.createdDate < cutoff
}

export function loadPlanner(): PlannerData {
  const empty: PlannerData = { version: PLANNER_VERSION, tasks: [] }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return empty
    const data = parsed as Record<string, unknown>
    // v1 (pre-notes), v2 (notes), v3 (routines), v4 (estimates), v5 (time of
    // day), v6 (priority), v7 (subtasks), v8 (specific-day routines), v9 (the
    // Someday list), v10 (monthly routines), v11 (routine rest days), v12
    // (every-N-days routines), v13 (task deadlines), v14 (yearly routines),
    // v15 (paused routines), v16 (routine end dates), v17 (completion times)
    // v18 (times-a-week routines), v19 (monthly-by-weekday routines), v20
    // (after-done routines), v21 (waiting tasks), v22 (counted tasks), v23 (calendar events) and v24 (daily routine steps) only add optional fields (or a repeat value old data never used), so every
    // version's tasks load cleanly into the current shape.
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].includes(data.version as number) || !Array.isArray(data.tasks)) return empty
    const cutoff = daysAgoStr(COMPLETED_RETENTION_DAYS)
    const tasks = data.tasks
      .filter(isTask)
      // Forget long-finished one-off tasks. Routines keep their full
      // completion log — it's what streaks are counted from, so trimming it
      // would cap every streak at the retention window. (History and the
      // weekly chart window their own views at render time.)
      .filter(t => !agedOut(t, cutoff))
    // Before v24 a routine's steps had no date. Date any checked ones today so
    // they read as they did; from tomorrow they start fresh like the routine.
    if ((data.version as number) < 24) {
      const today = todayStr()
      return {
        version: PLANNER_VERSION,
        tasks: tasks.map(t => (t.repeat && t.stepsDate === undefined && t.subtasks?.some(s => s.done) ? { ...t, stepsDate: today } : t)),
      }
    }
    return { version: PLANNER_VERSION, tasks }
  } catch {
    return empty
  }
}

export function savePlanner(data: PlannerData): void {
  // Anything the user removed since the last save is kept for 30 days in
  // Recently deleted (lib/trash). One-offs finished over a year ago are aged
  // out by loadPlanner on purpose, so they're left out.
  try {
    const cutoff = daysAgoStr(COMPLETED_RETENTION_DAYS)
    recordRemovals(localStorage.getItem(STORAGE_KEY), data.tasks, t => !agedOut(t, cutoff))
  } catch {
    // Never let the safety net stand in the way of saving.
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

// Put deleted tasks back exactly as they were. Returns how many returned
// (a task whose id is already in the planner is skipped).
export function restoreTasks(restored: Task[]): number {
  const { tasks } = loadPlanner()
  const have = new Set(tasks.map(t => t.id))
  const add = restored.filter(t => !have.has(t.id))
  if (add.length) savePlanner({ version: PLANNER_VERSION, tasks: [...tasks, ...add] })
  return add.length
}

// The last `n` calendar dates (local time), oldest first, ending with today.
export function lastNDates(n: number): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(daysAgoStr(i))
  return out
}

// How many tasks were completed on each date, across all of history. A one-off
// counts once on its completedDate; a routine counts on every day it was done.
// The shared basis for the weekly bars and the activity calendar.
export function completionCounts(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()
  const bump = (date: string) => counts.set(date, (counts.get(date) ?? 0) + 1)
  for (const t of tasks) {
    if (t.repeat) {
      for (const c of t.completions ?? []) bump(c)
    } else if (t.done && t.completedDate !== undefined) {
      bump(t.completedDate)
    }
  }
  return counts
}

// A daily consistency streak: how many days in a row, counting back from today,
// at least one task was completed. Today is a grace day — a not-yet-productive
// today never breaks a run that's going, but finishing something today extends
// it. Built from the same completion history the week bars and calendar read, so
// one-offs and routines both count. (Finished one-offs are trimmed after a year,
// so a run longer than that is honestly capped rather than overstated.)
export function activityStreak(tasks: Task[], today: string = todayStr()): number {
  const counts = completionCounts(tasks)
  const [y, m, d] = today.split('-').map(Number)
  const cursor = new Date(y, m - 1, d)
  let streak = 0
  for (let isToday = true; ; isToday = false) {
    const date = fmtDate(cursor)
    if ((counts.get(date) ?? 0) > 0) streak++
    else if (!isToday) break
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

// A read on the last `windowDays` of history, summarized into a few plain
// numbers: how much got done, on how many days, which weekday carried the most,
// and the longest run of consecutive active days. All derived from the same
// completion history the week bars and calendar read, so one-offs and routines
// both count. Scoped to a recent window (30 days by default) so the numbers
// read as "lately" rather than as an all-time total.
export type ActivityInsights = {
  windowDays: number
  total: number // tasks completed across the window
  activeDays: number // days in the window with at least one completion
  busiestDow: number | null // 0 = Sun … 6 = Sat, null when nothing's been done
  busiestCount: number // completions on that weekday, summed across the window
  bestStreak: number // longest run of consecutive active days in the window
}

export function activityInsights(
  tasks: Task[],
  windowDays: number = HISTORY_WINDOW_DAYS
): ActivityInsights {
  const counts = completionCounts(tasks)
  const byDow = new Array(7).fill(0)
  let total = 0
  let activeDays = 0
  let bestStreak = 0
  let run = 0
  for (const date of lastNDates(windowDays)) {
    const c = counts.get(date) ?? 0
    total += c
    if (c > 0) {
      activeDays++
      run++
      if (run > bestStreak) bestStreak = run
      byDow[weekdayOf(date)] += c
    } else {
      run = 0
    }
  }
  // The heaviest weekday, first-wins on a tie (Sun leads Sat) so the pick is
  // stable. Null while nothing's been done, though callers gate on total first.
  let busiestDow: number | null = null
  let busiestCount = 0
  for (let d = 0; d < 7; d++) {
    if (byDow[d] > busiestCount) {
      busiestCount = byDow[d]
      busiestDow = d
    }
  }
  return { windowDays, total, activeDays, busiestDow, busiestCount, bestStreak }
}

// A calendar year of history, summarized the same way as activityInsights plus
// a count for each of its twelve months. Only dates up to `today` are read, so
// the current year is a year to date. One-offs are trimmed after a year, so an
// older year's early months can read light; routines keep every completion.
export type YearInsights = {
  year: number
  total: number
  activeDays: number
  months: number[] // completions in Jan … Dec
  busiestMonth: number | null // 0 = Jan … 11 = Dec
  bestStreak: number
}

export function yearInsights(tasks: Task[], year: number, today: string = todayStr()): YearInsights {
  const counts = completionCounts(tasks)
  const months = new Array(12).fill(0)
  let total = 0
  let activeDays = 0
  let bestStreak = 0
  let run = 0
  const cursor = new Date(year, 0, 1)
  while (cursor.getFullYear() === year) {
    const date = fmtDate(cursor)
    if (date > today) break
    const c = counts.get(date) ?? 0
    if (c > 0) {
      total += c
      activeDays++
      months[cursor.getMonth()] += c
      run++
      if (run > bestStreak) bestStreak = run
    } else {
      run = 0
    }
    cursor.setDate(cursor.getDate() + 1)
  }
  let busiestMonth: number | null = null
  for (let m = 0; m < 12; m++) {
    if (months[m] > 0 && (busiestMonth === null || months[m] > months[busiestMonth])) busiestMonth = m
  }
  return { year, total, activeDays, months, busiestMonth, bestStreak }
}

// The calendar years with at least one completion on record, newest first.
export function yearsWithActivity(tasks: Task[], today: string = todayStr()): number[] {
  const years = new Set<number>()
  for (const [date, c] of completionCounts(tasks)) {
    if (c > 0 && date <= today) years.add(Number(date.slice(0, 4)))
  }
  return [...years].sort((a, b) => b - a)
}

// How many tasks were completed on each of the last 7 days, oldest first.
// Reads from the completion history the planner already retains.
export function weekActivity(tasks: Task[]): { date: string; count: number }[] {
  const counts = completionCounts(tasks)
  return lastNDates(7).map(date => ({ date, count: counts.get(date) ?? 0 }))
}

// One square in the activity calendar: a date, how many tasks were completed on
// it, and flags for the two special cells the grid renders differently.
export type CalendarCell = { date: string; count: number; isToday: boolean; isFuture: boolean }

// A calendar grid of the last `weeks` weeks, laid out from `weekStart` (0 =
// Sunday-first, 1 = Monday-first) and ending with the week containing today.
// Rows are weeks (oldest first), each a run of seven cells; days past today fill
// out the final week as `isFuture` blanks. Built from parts so weekday
// alignment is correct in every timezone.
export function activityCalendar(tasks: Task[], weeks = 5, today: string = todayStr(), weekStart = 0): CalendarCell[][] {
  const counts = completionCounts(tasks)
  const [ty, tm, td] = today.split('-').map(Number)
  // The day that closes today's week — the last cell of the grid's final row.
  const end = new Date(ty, tm - 1, td)
  end.setDate(end.getDate() + (6 - ((end.getDay() - weekStart + 7) % 7)))
  const cursor = new Date(end)
  cursor.setDate(end.getDate() - (weeks * 7 - 1))
  const rows: CalendarCell[][] = []
  for (let w = 0; w < weeks; w++) {
    const row: CalendarCell[] = []
    for (let d = 0; d < 7; d++) {
      const date = fmtDate(cursor)
      row.push({ date, count: counts.get(date) ?? 0, isToday: date === today, isFuture: date > today })
      cursor.setDate(cursor.getDate() + 1)
    }
    rows.push(row)
  }
  return rows
}

// A friendly heading for a past day: "Today"/"Yesterday", a weekday name
// within the past week ("Tuesday"), or "Mon, Jun 23" further back. The
// look-back counterpart of formatDayLabel, parsed from parts for the same
// timezone reasons.
export function formatPastDayLabel(dateStr: string): string {
  if (dateStr === todayStr()) return 'Today'
  if (dateStr === addDaysStr(-1)) return 'Yesterday'
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const [ty, tm, td] = todayStr().split('-').map(Number)
  const diff = Math.round((new Date(ty, tm - 1, td).getTime() - date.getTime()) / 86_400_000)
  return diff > 1 && diff < 7
    ? date.toLocaleDateString('en-US', { weekday: 'long' })
    : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export type HistoryDay = { date: string; items: Task[] }

// Everything completed in the last `days` days, grouped by day, newest first.
// Days with nothing done are skipped. A one-off lands on its completedDate; a
// routine appears on every day in its completion log, so the same task can
// show up under several days. Within a day, tasks read in the order they were
// finished: the recorded completion time leads, and where none was tracked the
// planned time of day stands in, so a day still reads chronologically. Anything
// with neither trails, in the order it was added.
export function historyByDay(tasks: Task[], days = COMPLETED_RETENTION_DAYS): HistoryDay[] {
  const today = todayStr()
  const cutoff = daysAgoStr(days - 1)
  const byDate = new Map<string, Task[]>()
  const add = (date: string, t: Task) => {
    if (date < cutoff || date > today) return
    const list = byDate.get(date)
    if (list) list.push(t)
    else byDate.set(date, [t])
  }
  for (const t of tasks) {
    if (t.repeat) {
      for (const c of t.completions ?? []) add(c, t)
    } else if (t.done && t.completedDate) {
      add(t.completedDate, t)
    }
  }
  // The minute a task belongs at within its day: when it was actually finished
  // if that was recorded, else its planned time of day, else nothing (sorted
  // last). Order-by-completion makes the look-back read as the day truly ran.
  const dayMinute = (t: Task, date: string): number | null => completionMinuteOn(t, date) ?? t.timeMin ?? null
  const byMinute = (date: string) => (a: Task, b: Task) => {
    const am = dayMinute(a, date)
    const bm = dayMinute(b, date)
    if (am == null && bm == null) return 0
    if (am == null) return 1
    if (bm == null) return -1
    return am - bm
  }
  return [...byDate.keys()]
    .sort()
    .reverse()
    .map(date => ({ date, items: byDate.get(date)!.sort(byMinute(date)) }))
}

export function newTask(text: string, date: string = todayStr()): Task {
  return {
    id: `t${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    text,
    done: false,
    createdDate: date,
  }
}

// A fresh, unchecked step. Its own id namespace ("s…") keeps it distinct from a
// task id, though the two never mix in the same list.
export function newSubtask(text: string): Subtask {
  return { id: `s${Date.now()}${Math.random().toString(36).slice(2, 6)}`, text, done: false }
}

// A task's steps as they stand on `date`. A routine's checks belong to the day
// they were made (`stepsDate`), so on any other day its steps read unchecked; a
// one-off's steps are returned as stored. (A routine turned into a one-off
// keeps its stepsDate until its steps next change, so old checks don't return.)
export function stepsOn(task: Task, date: string = todayStr()): Subtask[] {
  const subs = task.subtasks ?? []
  const daily = task.repeat !== undefined || task.stepsDate !== undefined
  if (!daily || task.stepsDate === date || !subs.some(s => s.done)) return subs
  return subs.map(s => (s.done ? { ...s, done: false } : s))
}

// How many of a task's steps are done, and how many there are. Zero total means
// the task has no checklist. Used for the progress pill on a task row.
export function subtaskProgress(task: Task, date: string = todayStr()): { done: number; total: number } {
  const subs = stepsOn(task, date)
  return { done: subs.filter(s => s.done).length, total: subs.length }
}

// Render a day's tasks as a plain-text checklist, ready to paste into a
// standup note, a message, or a journal. One line per task in the order given,
// with any time of day leading it, an estimate trailing in parentheses, and a
// checked box for finished ones. Tags stay in the text as written. A heading
// (the date) leads, so a pasted plan says which day it was. Callers pass tasks
// already in display order; an empty list yields just the heading.
export function formatPlanText(tasks: Task[], heading: string, hour12 = true): string {
  const lines = tasks.map(t => {
    const box = t.done ? '- [x]' : '- [ ]'
    const time = t.timeMin != null ? `${formatTime(t.timeMin, hour12)} · ` : ''
    const estimate = t.estimateMin ? ` (${formatDuration(t.estimateMin)})` : ''
    return `${box} ${time}${t.text}${estimate}`
  })
  return lines.length ? `${heading}\n\n${lines.join('\n')}` : heading
}

// A standup-style update: what got done on the last day anything was finished
// (usually yesterday; Friday on a Monday), then what's on today. Plain bullets
// with tags stripped, since the text is meant for a team chat. Today's list is
// the day in display order, with routines already resolved to today's done
// state; anything finished is marked "(done)". The look-back reaches two weeks;
// with nothing finished in that time, the update is just today's list.
export function formatStandupText(tasks: Task[], todayItems: Task[], hour12 = true): string {
  const today = todayStr()
  const last = historyByDay(tasks, 14).find(d => d.date < today)
  const line = (t: Task, suffix = '') => {
    const time = t.timeMin != null ? `${formatTime(t.timeMin, hour12)} · ` : ''
    return `- ${time}${stripTags(t.text)}${suffix}`
  }
  const sections: string[] = []
  if (last) {
    const seen = new Set<string>()
    const items = last.items.filter(t => (seen.has(t.id) ? false : (seen.add(t.id), true)))
    sections.push(`${formatPastDayLabel(last.date)}\n${items.map(t => `- ${stripTags(t.text)}`).join('\n')}`)
  }
  const todayLines = todayItems.map(t => line(t, t.done ? ' (done)' : ''))
  sections.push(`Today\n${todayLines.length ? todayLines.join('\n') : '- Nothing planned yet'}`)
  return sections.join('\n\n')
}

// --- Quick add parsing --------------------------------------------------------
// People say *when* at the end of a task without thinking: "Pay rent tomorrow",
// "Stretch every day". Quick-add reads that trailing phrase, schedules the task
// accordingly, and removes it from the title — so adding stays as fast as
// talking, and a routine never needs the repeat menu. Only a *trailing* phrase
// is recognized, and never the ambiguous word "today", so it can't quietly
// rewrite a real title like "Plan the week" or "What did I get done today".

export type QuickAddSchedule = { kind: 'date' | 'repeat' | 'someday' | 'waiting'; label: string }

export type QuickAdd = {
  text: string // the task title with any recognized schedule phrase removed
  date?: string // an explicit day (YYYY-MM-DD) read from the text
  repeat?: RepeatRule // a recurrence read from the text
  repeatEvery?: number // the N of an 'interval' ("every 3 days"), 'perWeek' ("3 times a week"), or 'after' ("3 days after done") recurrence
  repeatDays?: number[] // the weekdays of a 'days' recurrence ("every Mon and Thu"), 0 = Sun … 6 = Sat
  repeatWeekday?: number // the weekday a weeks-apart 'interval' or a monthly-by-weekday routine starts on, 0 = Sun … 6 = Sat
  repeatNth?: number // the week of the month a monthly routine lands on ("first Monday" is 1, "last" is -1)
  estimateMin?: number // a rough time estimate (minutes) read from the text
  timeMin?: number // a time of day (minutes since midnight) read from the text
  dueDate?: string // a deadline (YYYY-MM-DD) read from a "due …" phrase
  priority?: boolean // starred important, read from a trailing "!" flag
  someday?: boolean // parked in the Someday list, read from a trailing "someday"
  countTarget?: number // a counted task, read from "x8", "8x" or "8 times" (2–99)
  schedule?: QuickAddSchedule // what was recognized, for the live preview
}

// Trailing recurrence phrases, most specific first so "every weekday" isn't
// mistaken for a daily "every day". A leading \s+ keeps a bare word like
// "weekly" a literal task; the optional trailing period tolerates "tomorrow.".
const REPEAT_PHRASES: { re: RegExp; rule: RepeatRule; label: string }[] = [
  { re: /\s+(?:every\s+weekday|on\s+weekdays|weekdays?)\.?\s*$/i, rule: 'weekdays', label: 'Weekdays' },
  { re: /\s+(?:every\s+month|monthly)\.?\s*$/i, rule: 'monthly', label: 'Monthly' },
  { re: /\s+(?:every\s+year|yearly|annually)\.?\s*$/i, rule: 'yearly', label: 'Yearly' },
  { re: /\s+(?:every\s+week|weekly)\.?\s*$/i, rule: 'weekly', label: 'Weekly' },
  { re: /\s+(?:every\s*day|everyday|daily)\.?\s*$/i, rule: 'daily', label: 'Every day' },
]
// Trailing every-N-days phrases: "every other day", "every 3 days". These name
// an interval routine (a start-anchored cadence, N ≥ 2), so they're read before
// the fixed recurrences above — "every 3 days" is an interval, not a mistaken
// daily. A bare "every day"/"daily" stays with the daily rule above.
const INTERVAL_OTHER_RE = /\s+every\s+other\s+day\.?\s*$/i
const INTERVAL_N_RE = /\s+every\s+(\d{1,3})\s+days?\.?\s*$/i
// Weeks-apart phrases: "every other week", "every 2 weeks", "every 3 weeks",
// "biweekly", "fortnightly", "every fortnight" — each optionally followed by
// "on Friday" — and "every other Friday" / "every second Friday". These make
// an interval routine of 7 × N days; a named weekday sets the day it starts on.
const WEEKS_DOW = '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)s?'
const INTERVAL_WEEKS_RE = new RegExp(
  `\\s+(?:every\\s+(other|\\d{1,2})\\s+weeks?|every\\s+fortnight|bi-?weekly|fortnightly)(?:\\s+on\\s+${WEEKS_DOW})?\\.?\\s*$`,
  'i'
)
const INTERVAL_OTHER_DOW_RE = new RegExp(`\\s+every\\s+(?:other|second|2nd)\\s+${WEEKS_DOW}\\.?\\s*$`, 'i')

// Strip a trailing every-N-days or every-N-weeks phrase and resolve it to an
// interval count (2–365), plus the weekday it starts on when one is named.
// Returns null when nothing is recognized, when stripping would empty the
// title, or when the count is out of range.
function parseTrailingInterval(text: string): { text: string; every: number; weekday?: number } | null {
  const other = text.replace(INTERVAL_OTHER_RE, '').trim()
  if (other && other !== text) return { text: other, every: 2 }

  const otherDow = text.match(INTERVAL_OTHER_DOW_RE)
  if (otherDow) {
    const stripped = text.slice(0, otherDow.index).trim()
    if (stripped) return { text: stripped, every: 14, weekday: DOW3[otherDow[1].slice(0, 3).toLowerCase()] }
  }

  const weeks = text.match(INTERVAL_WEEKS_RE)
  if (weeks) {
    const n = !weeks[1] || weeks[1].toLowerCase() === 'other' ? 2 : Number(weeks[1])
    const stripped = text.slice(0, weeks.index).trim()
    if (stripped && n >= 2 && n <= 52) {
      const weekday = weeks[2] ? DOW3[weeks[2].slice(0, 3).toLowerCase()] : undefined
      return { text: stripped, every: n * 7, weekday }
    }
  }

  const nDays = text.match(INTERVAL_N_RE)
  if (nDays) {
    const n = Number(nDays[1])
    const stripped = text.replace(INTERVAL_N_RE, '').trim()
    if (stripped && n >= 2 && n <= 365) return { text: stripped, every: n }
  }
  return null
}

// Monthly-by-weekday phrases: "every first Monday", "every last Fri of the
// month", "the 2nd Tuesday of every month", "first Thu of each month", "monthly
// on the last Friday". These make a monthly routine on that week's weekday. A
// bare "every second Friday" is left to the every-other-week reading above; it
// only means the month's second Friday when the month is named.
const NTH_WORD = '(first|1st|second|2nd|third|3rd|fourth|4th|last)'
const MONTH_WORD = '(?:every|each)\\s+month|monthly'
const NTH_EVERY_RE = new RegExp(`\\s+(?:every|each)\\s+${NTH_WORD}\\s+${WEEKS_DOW}(\\s+(?:of\\s+(?:the|every|each)\\s+month|monthly))?\\.?\\s*$`, 'i')
const NTH_OF_MONTH_RE = new RegExp(`\\s+(?:on\\s+)?(?:the\\s+)?${NTH_WORD}\\s+${WEEKS_DOW}\\s+(?:of\\s+(?:every|each)\\s+month|${MONTH_WORD})\\.?\\s*$`, 'i')
const MONTHLY_ON_NTH_RE = new RegExp(`\\s+(?:${MONTH_WORD})\\s+on\\s+(?:the\\s+)?${NTH_WORD}\\s+${WEEKS_DOW}\\.?\\s*$`, 'i')
const NTH_VALUE: Record<string, number> = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, last: -1 }

// Strip a trailing monthly-by-weekday phrase and resolve it to the week of the
// month (1–4, or -1 for last) and the weekday. Returns null when nothing is
// recognized or when stripping would empty the title.
function parseTrailingMonthlyNth(text: string): { text: string; nth: number; weekday: number } | null {
  const every = text.match(NTH_EVERY_RE)
  if (every && !(/^(?:second|2nd)$/i.test(every[1]) && !every[3])) {
    const stripped = text.slice(0, every.index).trim()
    if (stripped) return { text: stripped, nth: NTH_VALUE[every[1].toLowerCase()], weekday: DOW3[every[2].slice(0, 3).toLowerCase()] }
  }
  const m = text.match(NTH_OF_MONTH_RE) ?? text.match(MONTHLY_ON_NTH_RE)
  if (!m) return null
  const stripped = text.slice(0, m.index).trim()
  if (!stripped) return null
  return { text: stripped, nth: NTH_VALUE[m[1].toLowerCase()], weekday: DOW3[m[2].slice(0, 3).toLowerCase()] }
}

// Trailing named-weekday recurrences: "every Monday", "each Tue and Thu",
// "every Mon, Wed & Fri", "on Mondays and Thursdays". These name a 'days'
// routine on exactly those weekdays, so they're read before the plain weekday
// date ("Friday"), which would otherwise take the last name as a one-off day and
// leave "every Mon Wed" in the title. A single name only counts after "every" or
// "each" — or in the plural after "on" — so "Call mom on Friday" is still a day.
const DOW_WORD = '(?:sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)'
const DOW_LIST = `${DOW_WORD}s?(?:(?:\\s*[,/&]\\s*|\\s*,?\\s+and\\s+|\\s+)${DOW_WORD}s?)*`
const EVERY_DAYS_RE = new RegExp(`\\s+(?:every|each)\\s+(${DOW_LIST})\\.?\\s*$`, 'i')
const ON_DAYS_RE = new RegExp(`\\s+on\\s+(${DOW_LIST})\\.?\\s*$`, 'i')
// A bare list of two or more names, or a plural, at the end ("Gym Mon Wed
// Fri", "Swim Tue/Thu", "Yoga Tuesdays") is a routine too; a single bare name
// ("Call mom Friday") stays a one-off day.
const BARE_DAYS_RE = new RegExp(`\\s+(${DOW_LIST})\\.?\\s*$`, 'i')
const WEEKDAY_FULL_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Strip a trailing named-weekday recurrence and resolve it to a weekday set.
// "on …" needs a plural or a list ("on Mondays", "on Mon and Thu") so a plain
// "on Monday" stays a date. A bare name follows the same rule.
// Returns null when nothing is recognized or when stripping would empty the title.
function parseTrailingWeekdays(text: string): { text: string; days: number[] } | null {
  const every = text.match(EVERY_DAYS_RE)
  const m = every ?? text.match(ON_DAYS_RE) ?? text.match(BARE_DAYS_RE)
  if (!m) return null
  const words = m[1].match(new RegExp(DOW_WORD, 'gi')) ?? []
  if (!every && words.length < 2 && !/days$/i.test(m[1])) return null
  const stripped = text.slice(0, m.index).trim()
  if (!stripped) return null
  const days = [...new Set(words.map(w => DOW3[w.slice(0, 3).toLowerCase()]))].sort((a, b) => a - b)
  return days.length ? { text: stripped, days } : null
}

// Trailing times-a-week phrases: "3 times a week", "twice a week", "once per
// week", "3x a week", "3x/week", "4 days a week". These name a perWeek routine —
// a count to reach on any days — so they're read before the fixed recurrences,
// where "once a week" would otherwise fall to nothing and "a week" to a date.
const PER_WEEK_RE =
  /\s+(once|twice|\d)\s*(?:x|times?|days?)?\s*(?:\/\s*|(?:a|per|each|every)\s+)(?:week|wk)\.?\s*$/i

// Strip a trailing times-a-week phrase and resolve it to a count (1–6). Returns
// null when nothing is recognized, when stripping would empty the title, or
// when the count is out of range (7 a week is just daily).
function parseTrailingPerWeek(text: string): { text: string; times: number } | null {
  const m = text.match(PER_WEEK_RE)
  if (!m) return null
  const word = m[1].toLowerCase()
  const times = word === 'once' ? 1 : word === 'twice' ? 2 : Number(word)
  // A bare digit needs a unit ("3x", "3 times") so "Read 2 a week" isn't read.
  if (/^\d$/.test(word) && !/\d\s*(?:x|times?|days?)/i.test(m[0])) return null
  const stripped = text.slice(0, m.index).trim()
  if (!stripped || times < 1 || times > 6) return null
  return { text: stripped, times }
}

// Trailing after-done phrases: "3 days after done", "every 2 weeks after it's
// done", "a week after finishing", "10 days after last time". These name an
// 'after' routine, whose clock restarts each time it's done.
const NUM_WORD: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }
const AFTER_DONE_RE =
  /\s+(?:every\s+)?(\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(days?|weeks?)\s+(?:after|since|from)\s+(?:(?:it'?s|it\s+is|i'?m|last|the\s+last)\s+)?(?:done|finished|finishing|completed|completing|doing\s+it|time)\.?\s*$/i

// Strip a trailing after-done phrase and resolve it to a gap in days (1–365).
// Returns null when nothing is recognized, when stripping would empty the
// title, or when the gap is out of range.
function parseTrailingAfterDone(text: string): { text: string; days: number } | null {
  const m = text.match(AFTER_DONE_RE)
  if (!m) return null
  const word = m[1].toLowerCase()
  const n = NUM_WORD[word] ?? Number(word)
  const days = /^w/i.test(m[2]) ? n * 7 : n
  const stripped = text.slice(0, m.index).trim()
  if (!stripped || days < 1 || days > 365) return null
  return { text: stripped, days }
}

// Trailing day phrases, each resolving the title to an absolute date so the
// preview and the stored task always agree. The three-letter prefix of a
// matched weekday name keys its day-of-week. "today" is intentionally absent,
// so a real title like "What did I get done today" is never rewritten.
const DOW3: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }
const TOMORROW_RE = /\s+(?:tomorrow|tmrw|tmw)\.?\s*$/i
const NEXT_WEEK_RE = /\s+next\s+week\.?\s*$/i
const IN_DAYS_RE = /\s+in\s+(\d{1,3})\s+days?\.?\s*$/i
const IN_WEEKS_RE = /\s+in\s+(\d{1,2})\s+weeks?\.?\s*$/i
// "the day after tomorrow" — read whole, before TOMORROW_RE would claim its last
// word and leave "the day after" on the title.
const DAY_AFTER_TOMORROW_RE = /\s+(?:the\s+)?day\s+after\s+(?:tomorrow|tmrw|tmw)\.?\s*$/i
// "in a week" (the spelled-out form of "in 1 week").
const IN_A_WEEK_RE = /\s+in\s+(?:a|one)\s+week\.?\s*$/i
// "in a month", "in 3 months": the same day of the month that many months on,
// pulled back to the month's last day when it's shorter (Jan 31 → Feb 28).
const IN_MONTHS_RE = /\s+in\s+(a|one|\d{1,2})\s+months?\.?\s*$/i
// "next month": the 1st of next month — the start of that month, not a guess at
// a day within it.
const NEXT_MONTH_RE = /\s+next\s+month\.?\s*$/i
// "end of the month" / "end of month": the last day of this month.
const END_OF_MONTH_RE = /\s+(?:at\s+)?(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?month\.?\s*$/i
// "end of the week" / "end of week": the coming Friday, the end of the working
// week — today when it's Friday, the following Friday on a weekend.
const END_OF_WEEK_RE = /\s+(?:at\s+)?(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?week\.?\s*$/i
const WEEKDAY_RE =
  /\s+(?:(?:on|next|this)\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\.?\s*$/i
// A trailing "weekend": "this weekend", "next weekend", "on the weekend", or a
// bare "weekend". A leading "next" points to the following week's weekend; the
// rest mean the one we're in or heading toward. Read like a weekday name, it
// lands the task on Saturday (see weekendStr). Tried before WEEKDAY_RE so the
// whole word is claimed here rather than left to a partial weekday match.
const WEEKEND_RE = /\s+(?:(this|next)\s+|on\s+(?:the\s+)?)?weekend\.?\s*$/i

// The three-letter prefix of a month name keys its month (0 = Jan … 11 = Dec),
// so "Aug", "August", and "Sept" all resolve the same way. The alternation
// below tolerates the common long forms and the "Sept" spelling of September.
const MONTH3: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
}
const MONTH_NAME =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
// A trailing calendar date, written either way round: "Aug 20", "on August 3rd",
// "20 Aug", "3rd of December". The day carries an optional ordinal suffix. A
// meridiem-less number and a required month name keep it clear of a time of day.
const MONTH_DAY_RE = new RegExp(`\\s+(?:on\\s+)?${MONTH_NAME}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\.?\\s*$`, 'i')
const DAY_MONTH_RE = new RegExp(`\\s+(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_NAME}\\.?\\s*$`, 'i')

// A trailing day of the month with no month named: "on the 15th", "on 1st",
// "on the 3". "on" is required (with "the" the ordinal suffix may be left
// off), so "Celebrate the 4th" or "Read chapter 3rd" stay plain titles. "due
// the 15th" and "by the 1st" are read by the deadline pass below.
const ON_MONTH_DAY_RE = /\s+on\s+(?:the\s+(\d{1,2})(?:st|nd|rd|th)?|(\d{1,2})(?:st|nd|rd|th))\.?\s*$/i
const THE_MONTH_DAY_RE = /\s+the\s+(\d{1,2})(?:st|nd|rd|th)?\.?\s*$/i
// A monthly routine on a day of the month: "on the 1st of every month", "the
// 15th of each month", "every 15th".
const MONTHLY_DAY_RE = /\s+(?:(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+of\s+(?:every|each)\s+month|(?:every|each)\s+(\d{1,2})(?:st|nd|rd|th)(?:\s+of\s+the\s+month)?)\.?\s*$/i

// Resolve a day of the month (1–31) to the next date that lands on it: this
// month if the day hasn't passed, otherwise the next month that has that day
// (so "the 31st" late in November is December 31). Null for a day no month has.
function nextDateOnDayOfMonth(day: number, from: string = todayStr()): string | null {
  if (day < 1 || day > 31) return null
  const [fy, fm] = from.split('-').map(Number)
  for (let i = 0; i < 13; i++) {
    const y = fy + Math.floor((fm - 1 + i) / 12)
    const m0 = (fm - 1 + i) % 12
    if (day > daysInMonth(y, m0)) continue
    const candidate = `${y}-${String(m0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (candidate >= from) return candidate
  }
  return null
}

// Strip a trailing day-of-month phrase matched by `re` and resolve it.
function parseTrailingDayOfMonth(text: string, re: RegExp): { text: string; date: string } | null {
  const m = text.match(re)
  if (!m) return null
  const stripped = text.slice(0, m.index).trim()
  const date = nextDateOnDayOfMonth(Number(m[1] ?? m[2]))
  return stripped && date ? { text: stripped, date } : null
}

// Days in a given month (0 = Jan … 11 = Dec) of a given year — day 0 of the
// next month is the last day of this one, so February's length follows the
// year's leap rule.
function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

// Resolve a bare month-and-day to the next date that lands on it (YYYY-MM-DD).
// Like a weekday name, a calendar date always points forward: a day already
// past this year rolls to next year. Returns null for a day the month can't
// hold (e.g. "Feb 30", or "Feb 29" in the coming non-leap years), so an
// impossible date stays literal text rather than being quietly moved.
function nextDateOnMonthDay(month0: number, day: number): string | null {
  const today = todayStr()
  const thisYear = Number(today.split('-')[0])
  for (const year of [thisYear, thisYear + 1]) {
    if (day < 1 || day > daysInMonth(year, month0)) continue
    const candidate = `${year}-${String(month0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (candidate >= today) return candidate
  }
  return null
}

// A trailing date written in numbers: "11/20", "on 11/20/26", "2026-11-20".
// The slash form is read in the order the browser's locale writes dates, so
// "3/4" is March 4 in the US and 3 April in the UK. Without a year it points
// forward like "Aug 20" (a day already past rolls to next year); with a year
// it must be today or later. An impossible or past date stays in the title.
const SLASH_DATE_RE = /\s+(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\.?\s*$/
const ISO_DATE_RE = /\s+(?:on\s+)?(\d{4})-(\d{2})-(\d{2})\.?\s*$/

let dayFirstCache: boolean | undefined
function localeDayFirst(): boolean {
  if (dayFirstCache === undefined) {
    try {
      const parts = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'numeric', day: 'numeric' })
        .formatToParts(new Date(2000, 11, 31))
      const types = parts.map(p => p.type)
      dayFirstCache = types.indexOf('day') < types.indexOf('month')
    } catch {
      dayFirstCache = false
    }
  }
  return dayFirstCache
}

function exactDateStr(year: number, month0: number, day: number): string | null {
  if (month0 < 0 || month0 > 11 || day < 1 || day > daysInMonth(year, month0)) return null
  const candidate = `${year}-${String(month0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return candidate >= todayStr() ? candidate : null
}

function parseTrailingNumericDate(text: string): { text: string; date: string } | null {
  const iso = text.match(ISO_DATE_RE)
  if (iso) {
    const stripped = text.slice(0, iso.index).trim()
    const date = exactDateStr(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    return stripped && date ? { text: stripped, date } : null
  }
  const slash = text.match(SLASH_DATE_RE)
  if (!slash) return null
  const stripped = text.slice(0, slash.index).trim()
  if (!stripped) return null
  const [a, b] = [Number(slash[1]), Number(slash[2])]
  const [month, day] = localeDayFirst() ? [b, a] : [a, b]
  if (month < 1 || month > 12) return null
  let date: string | null
  if (slash[3]) {
    const year = slash[3].length === 2 ? 2000 + Number(slash[3]) : Number(slash[3])
    date = exactDateStr(year, month - 1, day)
  } else {
    date = nextDateOnMonthDay(month - 1, day)
  }
  return date ? { text: stripped, date } : null
}

// The last day of the current month (YYYY-MM-DD).
function endOfMonthStr(): string {
  const d = new Date()
  const last = daysInMonth(d.getFullYear(), d.getMonth())
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(last).padStart(2, '0')}`
}

// N months from today (YYYY-MM-DD): the same day of the month, clamped to the
// target month's last day. With `first`, the 1st of that month instead.
function addMonthsStr(n: number, first = false): string {
  const d = new Date()
  const total = d.getMonth() + n
  const y = d.getFullYear() + Math.floor(total / 12)
  const m0 = total % 12
  const day = first ? 1 : Math.min(d.getDate(), daysInMonth(y, m0))
  return `${y}-${String(m0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// A trailing holiday that falls on the same date every year: "on Christmas",
// "on New Year's Eve", "by Valentine's Day". It needs "on" before it, or "by"
// / "due" / "before" (read as a deadline by parseTrailingDue), so a title that merely
// names one ("Buy Christmas gifts", "Plan Halloween") stays as typed.
// Holidays that move from year to year (Easter, Thanksgiving) are left out.
const APOS = `['’]?`
const HOLIDAYS: { re: string; month0: number; day: number }[] = [
  { re: `(?:christmas|xmas)\\s+eve`, month0: 11, day: 24 },
  { re: `(?:christmas|xmas)(?:\\s+day)?`, month0: 11, day: 25 },
  { re: `boxing\\s+day`, month0: 11, day: 26 },
  { re: `new\\s+year${APOS}s?${APOS}\\s+eve`, month0: 11, day: 31 },
  { re: `new\\s+year${APOS}s?${APOS}(?:\\s+day)?`, month0: 0, day: 1 },
  { re: `valentine${APOS}s?${APOS}(?:\\s+day)?`, month0: 1, day: 14 },
  { re: `(?:st\\.?|saint)\\s+patrick${APOS}s?${APOS}(?:\\s+day)?`, month0: 2, day: 17 },
  { re: `(?:the\\s+)?(?:fourth|4th)\\s+of\\s+july`, month0: 6, day: 4 },
  { re: `halloween`, month0: 9, day: 31 },
]
const HOLIDAY_RES = HOLIDAYS.map(h => ({
  ...h,
  re: new RegExp(`\\s+(on\\s+)?${h.re}\\.?\\s*$`, 'i'),
}))

function parseTrailingHoliday(text: string): { text: string; date: string } | null {
  for (const h of HOLIDAY_RES) {
    const m = text.match(h.re)
    if (!m) continue
    const stripped = text.slice(0, m.index).trim()
    // Without "on", only a deadline word may come before it ("by Christmas").
    if (!m[1] && !/\b(?:by|due|before)$/i.test(stripped)) return null
    const date = nextDateOnMonthDay(h.month0, h.day)
    return stripped && date ? { text: stripped, date } : null
  }
  return null
}

// Strip a trailing day phrase ("tomorrow", "friday", "this weekend", "in 3
// days", "next week", "in 2 weeks", "Aug 20", "20 August") and resolve it to an
// absolute date. Returns null when nothing is recognized, or when stripping
// would empty the title (so "friday" or "August" typed alone stays a literal task).
function parseTrailingDate(text: string): { text: string; date: string } | null {
  const dayAfter = text.replace(DAY_AFTER_TOMORROW_RE, '').trim()
  if (dayAfter && dayAfter !== text) return { text: dayAfter, date: addDaysStr(2) }

  const endOfMonth = text.replace(END_OF_MONTH_RE, '').trim()
  if (endOfMonth && endOfMonth !== text) return { text: endOfMonth, date: endOfMonthStr() }

  const endOfWeek = text.replace(END_OF_WEEK_RE, '').trim()
  if (endOfWeek && endOfWeek !== text) return { text: endOfWeek, date: new Date().getDay() === 5 ? todayStr() : nextWeekdayStr(5) }

  const nextMonth = text.replace(NEXT_MONTH_RE, '').trim()
  if (nextMonth && nextMonth !== text) return { text: nextMonth, date: addMonthsStr(1, true) }

  const inMonths = text.match(IN_MONTHS_RE)
  if (inMonths) {
    const n = /^\d+$/.test(inMonths[1]) ? Number(inMonths[1]) : 1
    const stripped = text.replace(IN_MONTHS_RE, '').trim()
    if (stripped && n >= 1 && n <= 24) return { text: stripped, date: addMonthsStr(n) }
  }

  const inAWeek = text.replace(IN_A_WEEK_RE, '').trim()
  if (inAWeek && inAWeek !== text) return { text: inAWeek, date: addDaysStr(7) }

  const tomorrow = text.replace(TOMORROW_RE, '').trim()
  if (tomorrow && tomorrow !== text) return { text: tomorrow, date: addDaysStr(1) }

  const nextWeek = text.replace(NEXT_WEEK_RE, '').trim()
  if (nextWeek && nextWeek !== text) return { text: nextWeek, date: addDaysStr(7) }

  const inWeeks = text.match(IN_WEEKS_RE)
  if (inWeeks) {
    const n = Number(inWeeks[1])
    const stripped = text.replace(IN_WEEKS_RE, '').trim()
    if (stripped && n >= 1 && n <= 52) return { text: stripped, date: addDaysStr(n * 7) }
  }

  const inDays = text.match(IN_DAYS_RE)
  if (inDays) {
    const n = Number(inDays[1])
    const stripped = text.replace(IN_DAYS_RE, '').trim()
    if (stripped && n >= 1 && n <= 365) return { text: stripped, date: addDaysStr(n) }
  }

  // A fixed-date holiday: "on Christmas", "by New Year's Eve".
  const holiday = parseTrailingHoliday(text)
  if (holiday) return holiday

  // A calendar date, either order ("Aug 20" or "20 Aug"). Both need a month
  // name, so a bare number is never mistaken for one; an impossible day leaves
  // the phrase in the title.
  const monthDay = text.match(MONTH_DAY_RE)
  if (monthDay) {
    const stripped = text.replace(MONTH_DAY_RE, '').trim()
    const date = nextDateOnMonthDay(MONTH3[monthDay[1].slice(0, 3).toLowerCase()], Number(monthDay[2]))
    if (stripped && date) return { text: stripped, date }
  }
  const dayMonth = text.match(DAY_MONTH_RE)
  if (dayMonth) {
    const stripped = text.replace(DAY_MONTH_RE, '').trim()
    const date = nextDateOnMonthDay(MONTH3[dayMonth[2].slice(0, 3).toLowerCase()], Number(dayMonth[1]))
    if (stripped && date) return { text: stripped, date }
  }
  // A date in numbers: "11/20", "11/20/26", "2026-11-20".
  const numeric = parseTrailingNumericDate(text)
  if (numeric) return numeric
  // A day of this month or the next: "on the 15th".
  const onDay = parseTrailingDayOfMonth(text, ON_MONTH_DAY_RE)
  if (onDay) return onDay

  // "this weekend" / "next weekend" — checked before a weekday name so the word
  // "weekend" is read whole rather than clipped at a stray weekday prefix.
  const weekend = text.match(WEEKEND_RE)
  if (weekend) {
    const stripped = text.replace(WEEKEND_RE, '').trim()
    if (stripped) return { text: stripped, date: weekendStr((weekend[1] ?? '').toLowerCase() === 'next') }
  }

  const weekday = text.match(WEEKDAY_RE)
  if (weekday) {
    const stripped = text.replace(WEEKDAY_RE, '').trim()
    if (stripped) return { text: stripped, date: nextWeekdayStr(DOW3[weekday[1].slice(0, 3).toLowerCase()]) }
  }

  return null
}

// A trailing deadline: "due today", "due Friday", "due Aug 20", "due tomorrow",
// "due in 3 days". It reuses the date grammar above, but only fires when the
// word "due" sits right before the date — so a plain trailing date ("Dentist
// Aug 20") still schedules the task onto that day, while "Submit report due Aug
// 20" leaves the task on today and reads Aug 20 as its deadline. "by" and "due
// by" read the same way ("Taxes by Friday"), except after a verb that makes
// "by" mean a visit ("Stop by Friday", "Swing by Aug 20"), where the date stays
// the task's day. "before" makes a deadline one day earlier ("before Friday"
// is due Thursday). Tried before the plain-date pass in the parse loop so the
// deadline case wins. Returns null when no "due", "by" or "before" precedes a date, or
// when stripping would leave no title.
const DUE_WORD_RE = /^(.+?)\s+(?:due(?:\s+by)?|by)$/i
const VISIT_BY_RE = /\b(?:stop|stopping|swing|swinging|drop|dropping|come|coming|pop|popping|pass|passing|stand|standing|go|going|walk|walking|drive|driving)$/i
// "before Friday" is a deadline too, but one day earlier: the task has to be
// done by Thursday. "Book flights before Friday" used to schedule a task named
// "Book flights before" onto Friday.
const BEFORE_WORD_RE = /^(.+?)\s+before$/i
function dueTitle(before: string): { title: string; dayEarlier: boolean } | null {
  const b = before.match(BEFORE_WORD_RE)
  if (b) {
    const title = b[1].trim()
    return title ? { title, dayEarlier: true } : null
  }
  const m = before.match(DUE_WORD_RE)
  if (!m) return null
  const title = m[1].trim()
  if (!title) return null
  // "Stop by Friday" is a visit on Friday, not a deadline — only "due" itself
  // overrides that ("Stop by due Friday" is still a deadline).
  if (!/\bdue(?:\s+by)?$/i.test(before) && VISIT_BY_RE.test(title)) return null
  return { title, dayEarlier: false }
}
function dueResult(before: string, date: string): { text: string; date: string } | null {
  const due = dueTitle(before)
  if (!due) return null
  if (!due.dayEarlier) return { text: due.title, date }
  // The day before, but never earlier than today ("before tomorrow" is today).
  const today = todayStr()
  const earlier = addDays(date, -1)
  return { text: due.title, date: earlier < today ? today : earlier }
}
function parseTrailingDue(text: string): { text: string; date: string } | null {
  // "due today" — the date grammar has no bare "today", so it's handled here.
  // "before today" has no day left to land on, so it stays as typed.
  const today = text.match(/\s+today\.?\s*$/i)
  if (today) {
    const head = text.slice(0, today.index)
    if (!BEFORE_WORD_RE.test(head)) {
      const due = dueResult(head, todayStr())
      if (due) return due
    }
  }
  // "due the 15th", "by the 1st" — a bare day of the month after "due" or "by".
  const theDay = parseTrailingDayOfMonth(text, THE_MONTH_DAY_RE)
  if (theDay) {
    const due = dueResult(theDay.text, theDay.date)
    if (due) return due
  }
  const parsed = parseTrailingDate(text)
  if (!parsed) return null
  // The date is only a deadline if "due", "by" or "before" is the word left right before it.
  return dueResult(parsed.text, parsed.date)
}

// Trailing time-estimate phrases: "30m", "45 min", "1h", "2 hours", "1h 30m".
// An hours unit always needs h/hr/hour and a minutes unit always needs
// m/min/minute, so a bare trailing number ("Read chapter 3", "Run 5km") is
// never mistaken for a duration. The combined form is tried first. A leading
// "for" is read as part of the phrase ("Gym 6pm for 1h", "Call for 20 min"), so
// it isn't left dangling on the title where it would also hide a time before it.
// "for an hour" and "for half an hour" read the same way; without the "for",
// those words stay in the title.
//
// Hours may carry a decimal ("1.5h", "for 2.5 hours", ".5 hr") and are rounded
// to the minute. Spoken halves read with "for": "for an hour and a half",
// "for 2 and a half hours", and "for an hour and 15 minutes".
const EST_HM_RE = /\s+(?:for\s+)?(\d{1,2})\s*h(?:rs?|ours?)?\s*(?:and\s+)?(\d{1,2})\s*m(?:ins?|inutes?)?\.?\s*$/i
const EST_H_RE = /\s+(?:for\s+)?(\d{1,2}(?:\.\d{1,2})?|\.\d{1,2})\s*h(?:rs?|ours?)?\.?\s*$/i
const EST_M_RE = /\s+(?:for\s+)?(\d{1,3})\s*m(?:ins?|inutes?)?\.?\s*$/i
const EST_HALF_HOUR_RE = /\s+for\s+(?:half\s+an|a\s+half)\s+hour\.?\s*$/i
const EST_AN_HOUR_RE = /\s+for\s+(?:an|one)\s+hour\.?\s*$/i
const EST_AND_HALF_RE = /\s+for\s+(an|one|\d{1,2})\s+(?:hours?\s+and\s+a\s+half|and\s+a\s+half\s+hours?)\.?\s*$/i
const EST_AN_HOUR_M_RE = /\s+for\s+(?:an|one)\s+hour\s+(?:and\s+)?(\d{1,2})\s*m(?:ins?|inutes?)?\.?\s*$/i

// "an"/"one" or a count of hours, as typed before "and a half".
function wholeHours(word: string): number {
  return /^\d+$/.test(word) ? Number(word) : 1
}

// Strip a trailing duration and resolve it to minutes (1–1440). Returns null
// when nothing is recognized, or when stripping would empty the title (so a
// bare "30m" stays a literal task).
function parseTrailingEstimate(text: string): { text: string; estimateMin: number } | null {
  const tries: { re: RegExp; minutes: (m: RegExpMatchArray) => number }[] = [
    // The spoken combined forms go first, so "for an hour and 15 minutes"
    // isn't read as a bare "15 minutes" with "for an hour and" left behind.
    { re: EST_AND_HALF_RE, minutes: m => wholeHours(m[1]) * 60 + 30 },
    { re: EST_AN_HOUR_M_RE, minutes: m => 60 + Number(m[1]) },
    { re: EST_HM_RE, minutes: m => Number(m[1]) * 60 + Number(m[2]) },
    { re: EST_H_RE, minutes: m => Math.round(Number(m[1]) * 60) },
    { re: EST_M_RE, minutes: m => Number(m[1]) },
    { re: EST_HALF_HOUR_RE, minutes: () => 30 },
    { re: EST_AN_HOUR_RE, minutes: () => 60 },
  ]
  for (const { re, minutes } of tries) {
    const match = text.match(re)
    if (!match) continue
    const min = minutes(match)
    const stripped = text.replace(re, '').trim()
    if (stripped && min >= 1 && min <= 1440) return { text: stripped, estimateMin: min }
  }
  return null
}

// Trailing time-of-day *ranges*: "9-11am", "9am-1pm", "9:30-10:30am",
// "2-3:30pm", "14:00-15:30". A range names a block — a start time and, from the
// gap between the two ends, a duration — so "Deep work 9-11am" becomes a 9 AM
// task with a 2h estimate in one phrase. A leading "from" or "at" is read as
// part of the phrase ("Sync at 9-11am"), so it isn't left on the title. A
// meridiem (am/pm) on either end or a 24-hour "HH:MM" on both is required,
// except after "from" ("Talk from 2:30 to 4") or "at" with a dash ("Lunch at
// 12-1"), where the hours are read the way a lone "at 6" is. A bare "Read
// pages 9-11" is never mistaken for a block, and "at 10 to 11" stays as typed,
// since it can mean ten to eleven.
const MERIDIEM = '(?:([ap])\\.?m\\.?)?'
const TIME_RANGE_RE = new RegExp(
  `\\s+(?:(from|at)\\s+)?(\\d{1,2})(?::([0-5]\\d))?\\s*${MERIDIEM}\\s*(-|–|—|to|until|till)\\s*(\\d{1,2})(?::([0-5]\\d))?\\s*${MERIDIEM}\\.?\\s*$`,
  'i'
)

// Strip a trailing time range and resolve it to a start time (minutes since
// midnight) and a duration (minutes). Returns null when nothing is recognized,
// when stripping would empty the title, or when the ends don't form a real
// forward block. `bare` is set when both hours were typed without AM or PM, so
// a part of the day said with them ("tonight from 7 to 9") can move the block.
function parseTrailingTimeRange(
  text: string,
  hour12 = false
): { text: string; timeMin: number; estimateMin: number; bare?: boolean } | null {
  const m = text.match(TIME_RANGE_RE)
  if (!m) return null
  const stripped = text.replace(TIME_RANGE_RE, '').trim()
  if (!stripped) return null
  const lead = m[1]?.toLowerCase()
  const sep = m[5].toLowerCase()
  const h1 = Number(m[2]), min1 = m[3] ? Number(m[3]) : 0, ap1 = m[4]?.toLowerCase()
  const h2 = Number(m[6]), min2 = m[7] ? Number(m[7]) : 0, ap2 = m[8]?.toLowerCase()

  let startMin: number
  let endMin: number
  let bare = false
  if (ap1 || ap2) {
    // 12-hour clock. Hours must be 1–12; a missing meridiem on one end borrows
    // the other's, so "9-11am" is all morning and "9am-11" likewise.
    if (h1 < 1 || h1 > 12 || h2 < 1 || h2 > 12) return null
    const to12 = (h: number, min: number, ap: string): number => (h % 12 + (ap === 'p' ? 12 : 0)) * 60 + min
    const startAp = ap1 ?? ap2!
    const endAp = ap2 ?? ap1!
    startMin = to12(h1, min1, startAp)
    endMin = to12(h2, min2, endAp)
    // A shared meridiem that lands the end at or before the start usually means
    // the block crosses noon ("11-1pm" is 11 AM–1 PM): flip the borrowed end.
    if (endMin <= startMin) {
      if (!ap2 && endAp === 'a') endMin = to12(h2, min2, 'p')
      else if (!ap1 && startAp === 'p') startMin = to12(h1, min1, 'a')
    }
  } else if (m[3] !== undefined && m[7] !== undefined && !(lead && hour12 && isBareHour(m[2]))) {
    // 24-hour clock on *both* ends ("14:00-15:30").
    if (h1 > 23 || h2 > 23) return null
    startMin = h1 * 60 + min1
    endMin = h2 * 60 + min2
  } else {
    // No AM or PM and not a full 24-hour pair: only after "from", or "at" with
    // a dash, does a pair of bare hours name a block.
    if (!(lead === 'from' || (lead === 'at' && /^[-–—]$/.test(sep)))) return null
    if (h1 > 23 || h2 > 23) return null
    // The start reads like a lone "at 6" (1 to 6 afternoon, 7 to 11 morning);
    // the end is the first of its two readings that comes after the start.
    startMin = guessMeridiem(h1, m[2], hour12) * 60 + min1
    endMin = h2 * 60 + min2
    if (hour12 && isBareHour(m[6])) {
      const h = h2 % 12
      endMin = [h * 60 + min2, (h + 12) * 60 + min2, (h + 24) * 60 + min2].find(e => e > startMin)!
    }
    bare = hour12 && isBareHour(m[2])
  }

  const estimateMin = endMin - startMin
  if (startMin < 0 || startMin > 1439 || estimateMin < 1 || estimateMin > 1440) return null
  return bare
    ? { text: stripped, timeMin: startMin, estimateMin, bare }
    : { text: stripped, timeMin: startMin, estimateMin }
}

// Trailing time-of-day phrases: "9am", "9:30 am", "at 2pm", "at 14:00", and
// the clock-face forms people type without a meridiem: "3:30" and "at 6". A
// bare trailing number with no "at" ("Read chapter 5", "Call 911") is never
// read as a time.
const TIME_AMPM_RE = /\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\s*$/i
const TIME_24H_RE = /\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\.?\s*$/i
const TIME_AT_HOUR_RE = /\s+at\s+([01]?\d|2[0-3])\.?\s*$/i

// A time typed without AM or PM on a 12-hour clock ("Coffee 3:30", "Call mom
// at 6"): 1 to 6 are read as afternoon or evening, 7 to 11 as morning, and 12
// as noon — the hours a day's plans usually fall in. A leading zero ("03:30"),
// an hour past 12, or the 24-hour clock setting keeps the time exactly as typed.
function guessMeridiem(h: number, raw: string, hour12: boolean): number {
  if (!hour12 || raw.startsWith('0') || h < 1 || h > 6) return h
  return h + 12
}

// An hour typed without AM or PM that could fall in either half of the day.
function isBareHour(raw: string): boolean {
  const h = Number(raw)
  return !raw.startsWith('0') && h >= 1 && h <= 12
}

// Strip a trailing time of day and resolve it to minutes since midnight.
// Returns null when nothing is recognized, or when stripping would empty the
// title (so a bare "9am" stays a literal task).
// `bare` is set when the hour was typed without AM or PM and could be either
// (1 to 12, no leading zero), so a part of the day said with it ("at 10
// tonight", "tomorrow morning at 6") can settle which half of the day it means.
function parseTrailingTime(text: string, hour12 = false): { text: string; timeMin: number; bare?: boolean } | null {
  const ampm = text.match(TIME_AMPM_RE)
  if (ampm) {
    let h = Number(ampm[1])
    const m = ampm[2] ? Number(ampm[2]) : 0
    const stripped = text.replace(TIME_AMPM_RE, '').trim()
    if (stripped && h >= 1 && h <= 12 && m <= 59) {
      if (h === 12) h = 0 // 12am → 0, 12pm → 12 (after the +12 below)
      if (ampm[3].toLowerCase() === 'p') h += 12
      return { text: stripped, timeMin: h * 60 + m }
    }
  }
  const h24 = text.match(TIME_24H_RE)
  if (h24) {
    const stripped = text.replace(TIME_24H_RE, '').trim()
    if (stripped) return { text: stripped, timeMin: guessMeridiem(Number(h24[1]), h24[1], hour12) * 60 + Number(h24[2]), bare: isBareHour(h24[1]) }
  }
  const atHour = text.match(TIME_AT_HOUR_RE)
  if (atHour) {
    const stripped = text.replace(TIME_AT_HOUR_RE, '').trim()
    if (stripped) return { text: stripped, timeMin: guessMeridiem(Number(atHour[1]), atHour[1], hour12) * 60, bare: isBareHour(atHour[1]) }
  }
  return null
}

// A trailing "today" is read only when the line also gives a time or a length
// ("Call 3pm today", "Pick up kids at 3:15 today"), so a title that merely ends in the word
// ("What did I get done today") keeps it.
const TRAILING_TODAY_RE = /\s+today\.?\s*$/i

// Trailing named times of day: "noon", "midnight", "morning", "tonight". People
// reach for the word before the clock face — "Lunch noon", "Call mom tonight",
// "Meds midnight" — so quick-add reads these the same way it reads "9am".
// "noon" and "midnight" are exact times. The vaguer words name a part of the
// day: on their own they take a conventional time (previewed before you commit,
// so the exact minute is never a surprise, and the time menu can nudge it
// after); next to a clock time ("tonight at 10", "at 6 tomorrow morning") they
// only settle whether that time is AM or PM. "this morning", "in the morning",
// and "at night" are tolerated, and "every morning", "each evening", or
// "nightly" also make the task a daily routine. A leading \s keeps a one-word
// task like "Morning" literal, and each phrase must leave a non-empty title.
const EXACT_TIME_PHRASES: { re: RegExp; timeMin: number }[] = [
  { re: /\s+(?:at\s+)?midnight\.?\s*$/i, timeMin: 0 },
  { re: /\s+(?:at\s+)?noon\.?\s*$/i, timeMin: 12 * 60 },
]

type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'
const DAY_PART_TIME: Record<DayPart, number> = { morning: 9 * 60, afternoon: 14 * 60, evening: 18 * 60, night: 21 * 60 }
const DAY_PART_RE = /\s+(?:(every|each)\s+|this\s+|in\s+the\s+|at\s+(?=night))?(morning|afternoon|evening|night)\.?\s*$/i
const TONIGHT_RE = /\s+(tonight|nightly)\.?\s*$/i

// Strip a trailing part of the day. `daily` is set when it was said as a habit
// ("every morning", "nightly"). Returns null when nothing is recognized or the
// title would be left empty.
function parseTrailingDayPart(text: string): { text: string; part: DayPart; daily: boolean } | null {
  const m = text.match(DAY_PART_RE)
  if (m) {
    const stripped = text.slice(0, m.index).trim()
    if (stripped) return { text: stripped, part: m[2].toLowerCase() as DayPart, daily: !!m[1] }
  }
  const t = text.match(TONIGHT_RE)
  if (t) {
    const stripped = text.slice(0, t.index).trim()
    if (stripped) return { text: stripped, part: 'night', daily: t[1].toLowerCase() === 'nightly' }
  }
  return null
}

// Settle an hour typed without AM or PM by the part of the day said with it:
// "morning at 6" is 6 AM, "tonight at 10" is 10 PM, "tonight at 1" is 1 AM.
// "12" is left as already read (noon), since "night at 12" could mean either.
function applyDayPart(timeMin: number, part: DayPart): number {
  const h = Math.floor(timeMin / 60) % 12 // 1–11, or 0 for 12
  const m = timeMin % 60
  if (h === 0) return timeMin
  const pm = part === 'afternoon' || part === 'evening' || (part === 'night' && h >= 5)
  return (pm ? h + 12 : h) * 60 + m
}

// A meal that opens or closes a title ("Dinner with Sam", "Team dinner",
// "Breakfast") says which half of the day a time without AM or PM means.
// Lunch and brunch are left out: the usual reading of their hours is already
// right. A meal word in the middle ("Buy dinner groceries") doesn't count.
const MEAL_PART_RE = /^(breakfast|dinner|supper)\b|\b(breakfast|dinner|supper)$/i
function mealDayPart(title: string): DayPart | null {
  const m = title.trim().match(MEAL_PART_RE)
  if (!m) return null
  return (m[1] ?? m[2]).toLowerCase() === 'breakfast' ? 'morning' : 'evening'
}

// Strip a trailing named time of day ("noon", "tonight") and resolve it to
// minutes since midnight. Returns null when nothing is recognized, or when
// stripping would empty the title (so a bare "noon" stays a literal task).
function parseTrailingExactTime(text: string): { text: string; timeMin: number } | null {
  for (const { re, timeMin } of EXACT_TIME_PHRASES) {
    const stripped = text.replace(re, '').trim()
    if (stripped && stripped !== text) return { text: stripped, timeMin }
  }
  return null
}

function parseTrailingNamedTime(text: string): { text: string; timeMin: number } | null {
  const exactTime = parseTrailingExactTime(text)
  if (exactTime) return exactTime
  const part = parseTrailingDayPart(text)
  return part ? { text: part.text, timeMin: DAY_PART_TIME[part.part] } : null
}

// Trailing relative near-term times: "in 30 min", "in 2 hours", "in an hour",
// "in half an hour". People capture something soon-to-do by how far off it is
// ("Call back in 30 min", "Leave in 2 hours") at least as readily as by the
// clock, so quick-add turns the offset into a time of day the same way it reads
// "2pm" — now plus the offset, rounded to the nearest 5 minutes. It's set apart
// from "in N days" / "in N weeks" (which pick a future day) by its unit, and
// from a bare "30m" estimate by the leading "in". `now` is passed in so the live
// preview and the committed task read the same clock.
const IN_MINUTES_RE = /\s+in\s+(\d{1,3})\s*(?:m|mins?|minutes?)\.?\s*$/i
const IN_HOURS_RE = /\s+in\s+(\d{1,2}(?:\.\d{1,2})?|\.\d{1,2})\s*(?:h|hrs?|hours?)\.?\s*$/i
const IN_AN_HOUR_RE = /\s+in\s+an\s+hour\.?\s*$/i
const IN_HALF_HOUR_RE = /\s+in\s+(?:half\s+an|a\s+half)\s+hour\.?\s*$/i
// "in an hour and a half", "in 2 and a half hours", "in an hour and 20 minutes".
const IN_AND_HALF_RE = /\s+in\s+(an|one|\d{1,2})\s+(?:hours?\s+and\s+a\s+half|and\s+a\s+half\s+hours?)\.?\s*$/i
const IN_AN_HOUR_M_RE = /\s+in\s+(?:an|one)\s+hour\s+(?:and\s+)?(\d{1,2})\s*(?:m|mins?|minutes?)\.?\s*$/i

// Resolve a trailing "in <duration>" to a time of day. Returns null when nothing
// is recognized, when the count is out of range, when stripping would empty the
// title, or when the result would spill past midnight — a phrase that can't land
// today is left in the title so it's noticed rather than silently dropped onto
// tomorrow.
function parseTrailingRelativeTime(text: string, now: number): { text: string; timeMin: number } | null {
  let re: RegExp | null = null
  let delta: number | null = null
  // The spoken combined forms first, so "in an hour and 20 minutes" isn't
  // read as "in 20 minutes" alone.
  const half = text.match(IN_AND_HALF_RE)
  if (half) {
    const n = wholeHours(half[1])
    if (n >= 1 && n <= 12) { re = IN_AND_HALF_RE; delta = n * 60 + 30 }
  }
  const hourMin = delta == null ? text.match(IN_AN_HOUR_M_RE) : null
  if (hourMin) {
    const n = Number(hourMin[1])
    if (n >= 1 && n <= 59) { re = IN_AN_HOUR_M_RE; delta = 60 + n }
  }
  const mins = delta == null ? text.match(IN_MINUTES_RE) : null
  if (mins) {
    const n = Number(mins[1])
    if (n >= 1 && n <= 600) { re = IN_MINUTES_RE; delta = n }
  }
  if (delta == null) {
    const hrs = text.match(IN_HOURS_RE)
    if (hrs) {
      const n = Number(hrs[1])
      if (n > 0 && n <= 12) { re = IN_HOURS_RE; delta = Math.round(n * 60) }
    }
  }
  // Checked before "in an hour" so the "half" isn't mistaken for it.
  if (delta == null && IN_HALF_HOUR_RE.test(text)) { re = IN_HALF_HOUR_RE; delta = 30 }
  if (delta == null && IN_AN_HOUR_RE.test(text)) { re = IN_AN_HOUR_RE; delta = 60 }
  if (re == null || delta == null) return null
  const stripped = text.replace(re, '').trim()
  if (!stripped) return null
  const timeMin = Math.round((now + delta) / 5) * 5
  if (timeMin >= 1440) return null
  return { text: stripped, timeMin }
}

// A trailing importance flag: one or more "!" at the very end, set off from the
// title by whitespace ("Submit report !", "Call the bank !!"). The leading \s is
// the whole guard against prose — an ordinary exclamation ("Ship it!", "We did
// it!!") has no space before the bang, so it's left literal. Peeled like the
// other trailing phrases and only when a non-empty title remains, so a lone "!"
// stays its own task.
const TRAILING_PRIORITY_RE = /\s+!+$/

// A trailing count — "x8", "8x", "×3", "8 times" — makes a counted task, done
// after that many check-offs ("Drink water x8"). "a day" / "per day" after it
// also makes the task repeat daily ("Drink water 8 times a day"). A leading \s
// keeps a bare "x8" a literal title; "3 times a week" is read as a routine
// first, so it never lands here.
const TRAILING_COUNT_RE = /\s+(?:[x×]\s?(\d{1,2})|(\d{1,2})\s?(?:[x×]|times))(\s+(?:a|per|each)\s+day)?\.?\s*$/i
function parseTrailingCount(text: string): { text: string; count: number; daily: boolean } | null {
  const m = text.match(TRAILING_COUNT_RE)
  if (!m) return null
  const count = Number(m[1] ?? m[2])
  const stripped = text.slice(0, m.index).trim()
  if (!stripped || count < 2 || count > 99) return null
  return { text: stripped, count, daily: !!m[3] }
}

// A trailing "someday" (or "some day" / "one day") parks the task in the Someday
// list — captured without committing it to a day. It's the words people already
// reach for ("Learn guitar someday", "Read that book one day"), so quick-add
// reads them the same way it reads "tomorrow", and the Today/Tomorrow/Someday
// toggle no longer needs a trip. Peeled only when a non-empty title remains, so a
// bare "someday" stays its own literal task; a day or recurrence typed alongside
// it wins, since a task with a real day isn't a someday task.
const TRAILING_SOMEDAY_RE = /\s+(?:some\s?day|one\s?day)\.?\s*$/i

// A single trailing hashtag, matched the same way tags.ts recognizes one (a
// leading letter, then up to 30 word characters or hyphens). Tags live inline in
// the task text, so a natural entry often ends with one — "Standup 10am #work".
// Peeling it aside lets the schedule phrase behind it be read, then it's put
// back; the leading \s keeps a task typed as just "#work" a literal title.
const TRAILING_TAG_RE = /\s#[A-Za-z][\w-]{0,29}$/

// Strip recognized trailing phrases from `input`, returning the cleaned title
// and everything found. People stack these in any order ("Standup 9am 15m",
// "Call Sam friday 2pm"), so each kind — recurrence, day, time of day, estimate
// — is peeled off the end in turn until none remains, at most one of each.
// Trailing hashtags are peeled aside the same way and reattached at the end, so
// a tag written after the schedule ("Gym 6pm every day #health") doesn't hide
// it. Never strips down to an empty title. Recurrence wins as the schedule,
// since the task will recur.
// Spoken forms of times and counts. People say "half past 3", "quarter to 5",
// "3 o'clock" and "in two weeks" as often as they type digits, so before the
// parse these are rewritten into the digit forms the parser already reads:
// "half past 3" becomes "3:30", "quarter to 5" "4:45", "3 o'clock" "3", and a
// number word right after "in", "for", "every" or "at" becomes its digits when a
// unit (or, after "at", a time) follows. Only those spots are touched, so "Read
// two books" keeps its words.
const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, 'forty five': 45,
  fifty: 50, sixty: 60, ninety: 90,
}
const NUMBER_WORD_SRC = Object.keys(NUMBER_WORDS)
  .sort((a, b) => b.length - a.length)
  .map((w) => w.replace(' ', '\\s+'))
  .join('|')
const CLOCK_HOUR_SRC = `1[0-2]|[1-9]|${Object.keys(NUMBER_WORDS).filter((w) => NUMBER_WORDS[w] <= 12).join('|')}`

function clockHour(word: string): number | null {
  const n = /^\d+$/.test(word) ? Number(word) : NUMBER_WORDS[word.toLowerCase()]
  return n >= 1 && n <= 12 ? n : null
}

function numberWord(word: string): number | undefined {
  return NUMBER_WORDS[word.toLowerCase().replace(/\s+/g, ' ')]
}

const SPOKEN_REWRITES: { re: RegExp; to: (...m: string[]) => string | null }[] = [
  {
    re: new RegExp(`\\b(half|quarter)\\s+past\\s+(${CLOCK_HOUR_SRC})\\b`, 'gi'),
    to: (_, part, h) => {
      const hour = clockHour(h)
      return hour ? `${hour}:${part.toLowerCase() === 'half' ? '30' : '15'}` : null
    },
  },
  {
    re: new RegExp(`\\b(?:a\\s+)?quarter\\s+(?:to|til|till|of)\\s+(${CLOCK_HOUR_SRC})\\b`, 'gi'),
    to: (_, h) => {
      const hour = clockHour(h)
      return hour ? `${hour === 1 ? 12 : hour - 1}:45` : null
    },
  },
  {
    re: new RegExp(`\\b(${CLOCK_HOUR_SRC})\\s*o['’]?\\s?clock\\b`, 'gi'),
    to: (_, h) => {
      const hour = clockHour(h)
      return hour ? String(hour) : null
    },
  },
  {
    re: new RegExp(
      `\\b(in|for|every)\\s+(${NUMBER_WORD_SRC})(?=\\s+(?:more\\s+|and\\s+a\\s+half\\s+)?(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\\b)`,
      'gi'
    ),
    to: (_, lead, n) => {
      const value = numberWord(n)
      return value ? `${lead} ${value}` : null
    },
  },
  {
    re: new RegExp(`\\bat\\s+(${CLOCK_HOUR_SRC})\\b(?!-)`, 'gi'),
    to: (_, h) => {
      if (/^\d/.test(h)) return null
      const hour = clockHour(h)
      return hour ? `at ${hour}` : null
    },
  },
]

// Reads the add box, spoken times and counts included. The rewritten form is
// used only when every rewritten piece was read as part of the schedule; if any
// would be left in the title ("Lunch at five guys"), the input is read exactly
// as typed instead, so a title never gains digits the person didn't type.
export function parseQuickAdd(input: string): QuickAdd {
  let spoken = input
  const inserted: string[] = []
  for (const { re, to } of SPOKEN_REWRITES) {
    spoken = spoken.replace(re, (whole, ...groups: unknown[]) => {
      const out = to(whole, ...groups.filter((g): g is string => typeof g === 'string'))
      if (out === null) return whole
      inserted.push(out)
      return out
    })
  }
  if (!inserted.length) return parseQuickAddTyped(input)
  const read = parseQuickAddTyped(spoken)
  const count = (text: string, piece: string) =>
    text.split(new RegExp(`(?<![\\w:])${piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w:])`, 'i')).length - 1
  if (inserted.some((piece) => count(read.text, piece) > count(input, piece))) return parseQuickAddTyped(input)
  return read
}

function parseQuickAddTyped(input: string): QuickAdd {
  let text = input.trim()
  if (!text) return { text }

  // The wall clock, read once so every relative phrase in this pass ("in 2
  // hours") resolves against the same moment.
  const now = currentMin()
  // The clock setting decides how a time typed without AM or PM is read.
  const hour12 = isHour12()

  let repeat: RepeatRule | undefined
  let repeatEvery: number | undefined
  let repeatDays: number[] | undefined
  let repeatWeekday: number | undefined
  let repeatNth: number | undefined
  let repeatLabel = ''
  let date: string | undefined
  let dueDate: string | undefined
  let timeMin: number | undefined
  let estimateMin: number | undefined
  let priority: boolean | undefined
  let someday: boolean | undefined
  let countTarget: number | undefined
  // A part of the day ("tonight", "every morning"), and whether the clock time
  // was typed without AM or PM — read together after the loop, so "at 10
  // tonight" and "tonight at 10" both land at 10 PM.
  let dayPart: DayPart | undefined
  let bareTime = false
  // Hashtags peeled off the end, newest first, so a schedule phrase sitting
  // behind them can be read. Reattached after the loop in their original order.
  const trailingTags: string[] = []

  // Peel one recognized trailing token per pass, newest match first, until a
  // pass finds nothing — so order in the text doesn't matter.
  for (;;) {
    // A trailing hashtag is set aside first each pass, so "Standup 10am #work"
    // reads the time behind it. Skipped when it would empty the title, leaving a
    // bare "#work" as its own literal task.
    const tag = text.match(TRAILING_TAG_RE)
    if (tag) {
      const stripped = text.slice(0, tag.index).trim()
      if (stripped) {
        trailingTags.unshift(tag[0].trim())
        text = stripped
        continue
      }
    }
    // A trailing "!" flags the task important. Peeled early each pass — like a
    // tag — so a schedule phrase written in front of it ("Report tomorrow !")
    // is still exposed to the checks below.
    if (!priority) {
      const stripped = text.replace(TRAILING_PRIORITY_RE, '').trim()
      if (stripped && stripped !== text) {
        priority = true
        text = stripped
        continue
      }
    }
    // A trailing "someday" parks the task in the backlog. Peeled here, alongside
    // the other flags, so a schedule phrase written in front of it is still read
    // in a later pass — though a real day and a "someday" together is a
    // contradiction the return resolves in the day's favor.
    if (!someday) {
      const stripped = text.replace(TRAILING_SOMEDAY_RE, '').trim()
      if (stripped && stripped !== text) {
        someday = true
        text = stripped
        continue
      }
    }
    if (repeat === undefined) {
      // An every-N-days interval is tried before the fixed phrases, so "every 3
      // days" reads as an interval rather than being missed by them.
      // "3 days after done" counts from each completion, so it's read before
      // anything that might claim part of it.
      const afterDone = parseTrailingAfterDone(text)
      if (afterDone) {
        text = afterDone.text
        repeat = 'after'
        repeatEvery = afterDone.days
        repeatLabel = formatAfterDone(afterDone.days)
        continue
      }
      const perWeek = parseTrailingPerWeek(text)
      if (perWeek) {
        text = perWeek.text
        repeat = 'perWeek'
        repeatEvery = perWeek.times
        repeatLabel = formatTimesPerWeek(perWeek.times)
        continue
      }
      // "every first Monday" is read before the weeks-apart phrases, so a named
      // week of the month isn't taken as "every other Friday".
      const monthlyNth = parseTrailingMonthlyNth(text)
      if (monthlyNth) {
        text = monthlyNth.text
        repeat = 'monthly'
        repeatNth = monthlyNth.nth
        repeatWeekday = monthlyNth.weekday
        repeatLabel = formatMonthlyNth(monthlyNth.nth, monthlyNth.weekday)
        continue
      }
      // "the 15th of every month", "every 1st": monthly, starting on that day.
      const monthlyDay = date === undefined ? parseTrailingDayOfMonth(text, MONTHLY_DAY_RE) : null
      if (monthlyDay) {
        text = monthlyDay.text
        repeat = 'monthly'
        date = monthlyDay.date
        continue
      }
      const interval = parseTrailingInterval(text)
      if (interval) {
        text = interval.text
        repeat = 'interval'
        repeatEvery = interval.every
        repeatWeekday = interval.weekday
        // A weeks-apart cadence names the weekday it will land on, counted
        // from the day it starts (today, or the named weekday's next date).
        repeatLabel = formatInterval(interval.every, interval.every % 7 === 0 ? routineStart({ repeatWeekday }, todayStr()) : undefined)
        continue
      }
      // Named weekdays ("every Mon and Thu") make a routine on just those days;
      // a set that matches a fixed cadence takes that rule instead.
      const named = parseTrailingWeekdays(text)
      if (named) {
        text = named.text
        const key = named.days.join(',')
        if (named.days.length === 7) {
          repeat = 'daily'
          repeatLabel = 'Every day'
        } else if (key === '1,2,3,4,5') {
          repeat = 'weekdays'
          repeatLabel = 'Weekdays'
        } else {
          repeat = 'days'
          repeatDays = named.days
          const set = formatRepeatDays(named.days)
          repeatLabel = named.days.length === 1 ? `Every ${WEEKDAY_FULL_NAMES[named.days[0]]}` : set === 'Weekends' ? set : `Every ${set}`
        }
        continue
      }
      const hit = REPEAT_PHRASES.find(({ re }) => {
        const stripped = text.replace(re, '').trim()
        return stripped && stripped !== text
      })
      if (hit) {
        text = text.replace(hit.re, '').trim()
        repeat = hit.rule
        repeatLabel = hit.label
        continue
      }
    }
    // A count ("x8", "8 times") is read after the routines, so "3 times a
    // week" stays a routine.
    if (countTarget === undefined) {
      const counted = parseTrailingCount(text)
      if (counted) {
        text = counted.text
        countTarget = counted.count
        if (counted.daily && repeat === undefined) {
          repeat = 'daily'
          repeatLabel = 'Every day'
        }
        continue
      }
    }
    // A deadline is read before a plain scheduled date, so "due Aug 20" dates
    // the deadline rather than being swallowed as the task's day.
    if (dueDate === undefined) {
      const due = parseTrailingDue(text)
      if (due) {
        text = due.text
        dueDate = due.date
        continue
      }
    }
    if (date === undefined) {
      const trailing = parseTrailingDate(text)
      if (trailing) {
        text = trailing.text
        date = trailing.date
        continue
      }
    }
    // A time range fills both slots at once ("9-11am" → 9 AM start, 2h long),
    // so it's tried before the single-time and estimate checks and only while
    // neither has been set.
    if (timeMin === undefined && estimateMin === undefined) {
      const range = parseTrailingTimeRange(text, hour12)
      if (range) {
        text = range.text
        timeMin = range.timeMin
        estimateMin = range.estimateMin
        bareTime = !!range.bare
        continue
      }
    }
    // "today" next to a time: read with the time, not left on the title.
    if (date === undefined) {
      const stripped = text.replace(TRAILING_TODAY_RE, '').trim()
      if (
        stripped &&
        stripped !== text &&
        (timeMin !== undefined ||
          estimateMin !== undefined ||
          parseTrailingEstimate(stripped) ||
          parseTrailingTimeRange(stripped, hour12) ||
          parseTrailingTime(stripped, hour12) ||
          parseTrailingNamedTime(stripped))
      ) {
        text = stripped
        date = todayStr()
        continue
      }
    }
    if (timeMin === undefined) {
      const time = parseTrailingTime(text, hour12)
      if (time) {
        text = time.text
        timeMin = time.timeMin
        bareTime = !!time.bare
        continue
      }
      // A relative near-term time — "in 30 min", "in 2 hours" — resolves to a
      // clock time now plus the offset. Tried before the estimate below so "in
      // 30 min" reads as a time rather than a bare "30m" duration.
      const relative = parseTrailingRelativeTime(text, now)
      if (relative) {
        text = relative.text
        timeMin = relative.timeMin
        continue
      }
      // "noon" and "midnight" read the same slot as a clock time.
      const exact = parseTrailingExactTime(text)
      if (exact) {
        text = exact.text
        timeMin = exact.timeMin
        continue
      }
    }
    // A part of the day — "tonight", "tomorrow morning", "every evening" — is
    // read whether or not a clock time was given, so neither is left on the
    // title. Its time (or AM/PM) is settled after the loop.
    if (dayPart === undefined) {
      const part = parseTrailingDayPart(text)
      if (part) {
        text = part.text
        dayPart = part.part
        if (part.daily && repeat === undefined) {
          repeat = 'daily'
          repeatLabel = 'Every day'
        }
        continue
      }
    }
    if (estimateMin === undefined) {
      const estimate = parseTrailingEstimate(text)
      if (estimate) {
        text = estimate.text
        estimateMin = estimate.estimateMin
        continue
      }
    }
    break
  }

  // A part of the day alone takes its usual time; with a clock time typed
  // without AM or PM, it decides which half of the day that time falls in.
  if (dayPart) {
    if (timeMin === undefined) timeMin = DAY_PART_TIME[dayPart]
    else if (bareTime) timeMin = applyDayPart(timeMin, dayPart)
  } else if (timeMin !== undefined && bareTime) {
    // With no part of the day said, a meal named in the title settles it the
    // same way: "Dinner at 7" is 7 PM, "Breakfast at 6" is 6 AM.
    const meal = mealDayPart(text)
    if (meal) timeMin = applyDayPart(timeMin, meal)
  }

  // Put the peeled tags back on the title, so they still render as chips and
  // drive the tag filter — only the schedule phrase between them was removed.
  if (trailingTags.length > 0) text = `${text} ${trailingTags.join(' ')}`.trim()

  // A day typed with a routine is the day it starts ("Rent monthly on the 1st",
  // "Review weekly from Friday"), so the label names that day.
  if (repeat && date && repeatWeekday === undefined) {
    const [y, m, d] = date.split('-').map(Number)
    if (repeat === 'monthly') repeatLabel = `Monthly on the ${ordinalDay(d)}`
    else if (repeat === 'yearly') repeatLabel = `Yearly on ${new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
    else if (repeat === 'interval' && repeatEvery && repeatEvery % 7 === 0) repeatLabel = formatInterval(repeatEvery, date)
    else repeatLabel = `${repeatLabel}, from ${formatDayLabel(date).replace(/^(Today|Tomorrow)$/, w => w.toLowerCase())}`
  }

  // A real day or recurrence wins over "someday" — a task with a day to sit on
  // isn't a backlog item — so the someday flag only stands when neither was read.
  const isSomeday = !!someday && !repeat && !date

  const schedule: QuickAddSchedule | undefined = repeat
    ? { kind: 'repeat', label: repeatLabel }
    : date
      ? { kind: 'date', label: formatDayLabelDated(date) }
      : isSomeday
        ? { kind: 'someday', label: 'Someday' }
        : undefined

  return { text, date, repeat, repeatEvery, repeatDays, repeatWeekday, repeatNth, estimateMin, timeMin, dueDate, priority, someday: isSomeday, countTarget, schedule }
}

// What an edited title changed beyond its words: the schedule phrases the add
// box understands ("3pm", "tomorrow", "for 1h", "by Fri", "!", "every Monday"),
// read from the new title. Only the fields actually applied are set, so the row
// preview and the confirmation toast describe exactly what will happen.
export type TitleEdit = {
  text: string // the title as it will be saved
  applied: QuickAdd | null // the recognized phrases that were applied, or null if none
}

const EDIT_FIELDS = ['date', 'repeat', 'repeatEvery', 'repeatDays', 'repeatWeekday', 'repeatNth', 'estimateMin', 'timeMin', 'dueDate', 'priority', 'someday', 'countTarget'] as const

// Read an edited task title the way the add box reads a new one. A phrase is
// applied only when it says something the old title didn't — so fixing a typo
// in an older title that happens to end in "monthly" or "Friday" leaves it as
// plain words, exactly as before. A routine keeps its own days, so a title
// naming a day or "someday" on one is saved as typed. A title that would be
// emptied by the phrases (just "tomorrow") is also kept as typed.
// Several times of day on one line: "Meds every day at 8am and 8pm", "Feed
// the cat 7:30 and 6pm", "Stretch at 9, 1 and 5". Each time becomes its own
// line, worded as if typed alone ("Meds every day at 8am", "Meds every day at
// 8pm"), so a line naming two times adds one task for each. Without a leading
// "at", every time needs an AM/PM or a colon, so "Read chapters 2 and 3" is
// left alone. The split is used only when every piece reads as a timed task
// with the same title; otherwise the line is returned as typed.
const MULTI_TIME_SRC = '(?:\\d{1,2}(?::[0-5]\\d)?\\s*(?:[ap]\\.?m\\.?)?|noon|midnight)'
const MULTI_TIME_RE = new RegExp(
  `(\\s+at)?\\s+(${MULTI_TIME_SRC}(?:\\s*,\\s*${MULTI_TIME_SRC})*\\s*,?\\s+(?:and|&)\\s+(?:at\\s+)?${MULTI_TIME_SRC})(?=\\s|$|[.,])`,
  'i'
)
export function splitTimesOfDay(line: string): string[] {
  const m = line.match(MULTI_TIME_RE)
  if (!m || m.index == null) return [line]
  const times = m[2]
    .split(/\s*,\s*(?:and\s+|&\s+)?(?:at\s+)?|\s+(?:and|&)\s+(?:at\s+)?/i)
    .map(t => t.trim())
    .filter(Boolean)
  if (times.length < 2 || times.length > 6) return [line]
  if (!m[1] && !times.every(t => /[ap]\.?m\.?$|:|noon|midnight/i.test(t))) return [line]
  const before = line.slice(0, m.index)
  const after = line.slice(m.index + m[0].length)
  const pieces = times.map(t => `${before} at ${t}${after}`)
  const read = pieces.map(p => parseQuickAdd(p))
  if (read.some(r => r.timeMin == null || r.text !== read[0].text)) return [line]
  if (new Set(read.map(r => r.timeMin)).size !== read.length) return [line]
  return pieces
}

export function readTitleEdit(task: Task, input: string): TitleEdit {
  const text = input.trim()
  const before = parseQuickAdd(task.text)
  const after = parseQuickAdd(text)
  const present = (v: unknown) => v !== undefined && v !== false
  // A routine keeps its own days: a title naming a day on one is saved as typed.
  if (task.repeat && !after.repeat && (after.date || after.someday)) return { text, applied: null }
  const isNew = EDIT_FIELDS.some(k => present(after[k]) && JSON.stringify(after[k]) !== JSON.stringify(before[k]))
  if (!isNew || !after.text) return { text, applied: null }
  const applied: QuickAdd = {
    text: after.text,
    timeMin: after.timeMin,
    estimateMin: after.estimateMin,
    dueDate: after.dueDate,
    priority: after.priority || undefined,
    countTarget: after.countTarget,
  }
  if (after.repeat) {
    Object.assign(applied, { date: after.date, repeat: after.repeat, repeatEvery: after.repeatEvery, repeatDays: after.repeatDays, repeatWeekday: after.repeatWeekday, repeatNth: after.repeatNth, schedule: after.schedule })
  } else if (after.date || after.someday) {
    Object.assign(applied, { date: after.date, someday: after.someday || undefined, schedule: after.schedule })
  }
  return { text: after.text, applied }
}

// Apply a title edit to a task: the new title, plus whatever schedule the edit
// named. A one-off given a recurrence becomes a routine anchored to today, the
// same as one typed into the add box; a day moves it there (out of Someday).
export function applyTitleEdit(task: Task, edit: TitleEdit): Task {
  const next: Task = { ...task, text: edit.text }
  const a = edit.applied
  if (!a) return next
  if (a.timeMin != null) next.timeMin = a.timeMin
  if (a.estimateMin) next.estimateMin = a.estimateMin
  if (a.dueDate) next.dueDate = a.dueDate
  if (a.priority) next.priority = true
  if (a.countTarget) next.countTarget = a.countTarget
  if (a.repeat) {
    if (!task.repeat) {
      next.createdDate = routineStart(a, todayStr())
      next.someday = undefined
      next.done = false
      next.completedDate = undefined
      next.completedAt = undefined
      next.completions = []
    }
    next.repeat = a.repeat
    next.repeatDays = a.repeat === 'days' ? a.repeatDays : undefined
    next.repeatEvery = a.repeat === 'interval' || a.repeat === 'perWeek' || a.repeat === 'after' ? a.repeatEvery : undefined
    next.repeatNth = a.repeat === 'monthly' ? a.repeatNth : undefined
    // An existing routine renamed to "every other Friday" keeps its start (and
    // so its history), moved forward only as far as the first Friday after it.
    if (task.repeat && a.repeatWeekday != null) next.createdDate = routineStart(a, task.createdDate)
    // A routine renamed with a day ("monthly on the 1st") moves to start there.
    else if (task.repeat && a.date) next.createdDate = a.date
  } else if (a.date) {
    next.createdDate = a.date
    next.someday = undefined
  } else if (a.someday) {
    next.createdDate = todayStr()
    next.someday = true
    next.waitingSince = undefined
  }
  return next
}

// "8 times", for the add preview and an edit's confirmation.
export function formatCountTarget(n: number): string {
  return `${n} times`
}

// A short, plain description of an applied edit: "Tomorrow · 3 – 4 PM · due Fri".
export function describeTitleEdit(a: QuickAdd, hour12 = true): string {
  const parts: string[] = []
  if (a.schedule) parts.push(a.schedule.label)
  if (a.timeMin != null && a.estimateMin) parts.push(formatTimeRange(a.timeMin, a.estimateMin, hour12))
  else if (a.timeMin != null) parts.push(formatTime(a.timeMin, hour12))
  else if (a.estimateMin) parts.push(formatDuration(a.estimateMin))
  if (a.dueDate) parts.push(formatDueDated(a.dueDate))
  if (a.priority) parts.push('starred')
  if (a.countTarget) parts.push(formatCountTarget(a.countTarget))
  return parts.join(' · ')
}

// --- Backup & restore ---------------------------------------------------------
// The planner lives only in this browser, so the one real risk is losing it:
// clearing the browser, or switching to a new device. Export writes the tasks
// (plus notes, lists and tag colors, from lib/backup) to a file the user keeps; import reads one back and merges it in. The wire
// format is just the stored task shape wrapped with a marker, so any version's
// export imports cleanly (tasks only ever gain optional fields).

const EXPORT_MARKER = 'better-every-day/tasks'

export type TaskExport = {
  format: typeof EXPORT_MARKER
  version: typeof PLANNER_VERSION
  exportedAt: string
  tasks: Task[]
  // Notes, lists and tag colors kept under their own keys (see lib/backup).
  // Optional: exports from before Day 117 don't have it.
  extras?: unknown
}

// A dated, human-readable filename so backups sort and self-describe on disk.
export function exportFilename(date: string = todayStr()): string {
  return `better-every-day-${date}.json`
}

// Serialize the current tasks to the export format. `at` is injected so the
// caller owns the clock (this module's other date helpers read it directly,
// but a timestamp is data worth keeping explicit).
export function serializeExport(tasks: Task[], extras?: unknown, at: string = new Date().toISOString()): string {
  const payload: TaskExport = {
    format: EXPORT_MARKER,
    version: PLANNER_VERSION,
    exportedAt: at,
    tasks,
    ...(extras === undefined ? {} : { extras }),
  }
  return JSON.stringify(payload, null, 2)
}

// Read tasks back out of an exported file. Lenient about the wrapper (accepts
// our envelope, a raw planner blob, or a bare task array) but strict about the
// tasks themselves — anything that isn't a valid Task is dropped. Throws a
// human-readable message when the file clearly isn't a backup, so the UI can
// show it verbatim. `extras` is the backup's non-task data, unvalidated (the
// restore in lib/backup checks it piece by piece), or undefined if absent.
export function parseImportedTasks(raw: string): { tasks: Task[]; extras: unknown } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error("That file isn't valid JSON — pick a backup exported from here.")
  }
  const rawTasks: unknown[] | null = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as Record<string, unknown>).tasks)
      ? ((parsed as Record<string, unknown>).tasks as unknown[])
      : null
  if (!rawTasks) {
    throw new Error("That doesn't look like a Better Every Day backup.")
  }
  const valid = rawTasks.filter(isTask)
  if (rawTasks.length > 0 && valid.length === 0) {
    throw new Error("That backup didn't contain any readable tasks.")
  }
  const extras = Array.isArray(parsed) ? undefined : (parsed as Record<string, unknown>).extras
  return { tasks: valid, extras }
}

// Merge imported tasks into what's already here. Existing tasks always win on
// an id collision, so importing never overwrites or duplicates — it only adds
// what's genuinely new. Returns how many were added so the UI can report it.
export function mergeTasks(existing: Task[], incoming: Task[]): { tasks: Task[]; added: number } {
  const have = new Set(existing.map(t => t.id))
  const seen = new Set<string>()
  const fresh = incoming.filter(t => {
    if (have.has(t.id) || seen.has(t.id)) return false
    seen.add(t.id)
    return true
  })
  return { tasks: fresh.length ? [...existing, ...fresh] : existing, added: fresh.length }
}

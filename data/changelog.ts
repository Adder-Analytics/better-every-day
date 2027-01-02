export type ChangeType = 'feature' | 'design' | 'fix' | 'speed' | 'content'

export type ChangelogEntry = {
  day: number
  date: string // YYYY-MM-DD, the date it shipped
  title: string // short and OG-card friendly
  description: string // a plain, factual note of what changed
  type?: ChangeType
}

// Append-only: new entries go at the END of this array, one per day.
// Day numbers must be strictly sequential (1, 2, 3, ...).
export const changelog: ChangelogEntry[] = [
  {
    day: 1,
    date: '2026-06-09',
    title: 'Better Every Day is born',
    description:
      'The initial planner: add tasks for today, check them off, and carry unfinished ones over to the next day. Everything is stored locally in the browser.',
    type: 'feature',
  },
  {
    day: 2,
    date: '2026-06-10',
    title: 'Confetti when you finish everything',
    description: 'Checking off the last task of the day triggers a brief confetti burst.',
    type: 'design',
  },
  {
    day: 3,
    date: '2026-06-11',
    title: 'Press n to add a task',
    description: 'Pressing n anywhere on the page focuses the task input.',
    type: 'feature',
  },
  {
    day: 4,
    date: '2026-06-12',
    title: 'Double-click to edit any task',
    description:
      'Tasks can be edited in place — double-click the text or use the pencil icon. Enter saves, Escape cancels.',
    type: 'feature',
  },
  {
    day: 5,
    date: '2026-06-13',
    title: 'Drag tasks to reorder them',
    description: 'Tasks can be reordered by dragging the grip handle that appears on hover.',
    type: 'feature',
  },
  {
    day: 6,
    date: '2026-06-14',
    title: 'See your week at a glance',
    description:
      'A small bar chart shows how many tasks were completed on each of the last 7 days. It appears once there is any history.',
    type: 'feature',
  },
  {
    day: 7,
    date: '2026-06-15',
    title: 'Add a note to any task',
    description:
      'Tasks can carry a free-text note, added from the note icon and edited with a double-click. Cmd/Ctrl+Enter saves.',
    type: 'feature',
  },
  {
    day: 8,
    date: '2026-06-16',
    title: 'Finished tasks drop to the bottom',
    description:
      'Completed tasks now sort below the ones still to do, keeping relative order within each group. Drag-to-reorder still works.',
    type: 'design',
  },
  {
    day: 9,
    date: '2026-06-17',
    title: 'Focus mode: one task at a time',
    description:
      'Focus mode shows a single task front and center; checking it off advances to the next. Esc or "Exit focus" returns to the full list.',
    type: 'feature',
  },
  {
    day: 10,
    date: '2026-06-18',
    title: 'Your tab counts what’s left',
    description:
      'The tab title shows how many tasks remain, like "(3) Better Every Day". The count disappears when everything is done.',
    type: 'feature',
  },
  {
    day: 11,
    date: '2026-06-19',
    title: 'Links in notes are clickable',
    description: 'URLs in task notes (including bare www. links) now render as clickable links.',
    type: 'feature',
  },
  {
    day: 12,
    date: '2026-06-20',
    title: 'A greeting that knows the hour',
    description: 'The header greeting now follows the time of day.',
    type: 'design',
  },
  {
    day: 13,
    date: '2026-06-21',
    title: 'Plan tomorrow tonight',
    description:
      'A Today/Tomorrow toggle on the add box queues tasks for tomorrow. They wait in their own section and move into today when the date changes.',
    type: 'feature',
  },
  {
    day: 14,
    date: '2026-06-22',
    title: 'Move a task to tomorrow',
    description:
      'A task can be pushed to tomorrow from its row, complementing the existing "Do today" action on carryovers.',
    type: 'feature',
  },
  {
    day: 15,
    date: '2026-06-22',
    title: 'Light, dark, or system',
    description:
      'A theme switcher in the header offers light, dark, or system, applied before first paint so there is no flash. The app also now renders in its intended typeface.',
    type: 'feature',
  },
  {
    day: 16,
    date: '2026-06-23',
    title: 'Tasks that repeat',
    description:
      'Tasks can repeat every day, on weekdays, or weekly. Routines return each due day, with completion tracked per day, and never clutter carryovers.',
    type: 'feature',
  },
  {
    day: 17,
    date: '2026-06-25',
    title: 'Export and import your tasks',
    description:
      'A "Your data" card exports tasks to a JSON backup file and imports one back. Imports merge by id rather than overwrite.',
    type: 'feature',
  },
  {
    day: 18,
    date: '2026-06-26',
    title: 'Type the day, skip the menus',
    description:
      'The add box parses trailing phrases — "tomorrow", "every day", "weekdays", "weekly" — and shows a preview of what will be created. The word "today" is left alone.',
    type: 'feature',
  },
  {
    day: 19,
    date: '2026-06-27',
    title: 'Schedule a task for any day',
    description:
      'Tasks can be scheduled for any date, typed ("friday", "in 3 days", "next week") or picked from a calendar menu. Scheduled tasks group under their day and move into today when it arrives.',
    type: 'feature',
  },
  {
    day: 20,
    date: '2026-06-28',
    title: 'Estimate how long a task takes',
    description:
      'Tasks can carry a rough time estimate, typed inline ("30m", "1h 30m") or picked from the clock menu. A summary line shows total time planned for the day.',
    type: 'feature',
  },
  {
    day: 21,
    date: '2026-06-29',
    title: 'Give a task a time of day',
    description:
      'Tasks can have a time of day, typed inline ("9am", "at 14:00") or set from the schedule menu. Timed tasks sort to the top chronologically and lead Focus mode.',
    type: 'feature',
  },
  {
    day: 22,
    date: '2026-06-30',
    title: 'A live line for right now',
    description:
      'A "now" line tracks the clock and sits in the agenda between past and upcoming timed tasks. The next timed task shows how soon it starts.',
    type: 'feature',
  },
  {
    day: 23,
    date: '2026-07-01',
    title: 'Reminders when a task’s time arrives',
    description:
      'Optional browser notifications fire when a timed task is due, toggled by a bell in the header. They only fire while the tab is open; nothing leaves the device.',
    type: 'feature',
  },
  {
    day: 24,
    date: '2026-07-02',
    title: 'Install it, and use it by touch',
    description:
      'The planner is now an installable web app with a proper icon set, manifest, and theme color. On touch screens, task actions moved from hover-only icons (which never appeared there) to a visible menu on each task. Also: the weekly chart’s bars, which had been collapsing to zero height, render again; the changelog became a plain log; and the header lost its duplicate day counter.',
    type: 'feature',
  },
  {
    day: 25,
    date: '2026-07-03',
    title: 'Look back at what you got done',
    description:
      'A History page lists completed tasks from the last 30 days, grouped by day with the newest first. Routines appear on each day they were finished. It opens from the count on the weekly activity card.',
    type: 'feature',
  },
  {
    day: 26,
    date: '2026-07-04',
    title: 'Streaks for routines',
    description:
      'Repeating tasks now show their current streak once it reaches two — consecutive due days completed, counted by each routine’s own cadence, so a weekend never breaks a weekday streak and an unfinished today never breaks anything. The History page lists every live streak alongside the routine’s best-ever run. Routine completion logs are no longer trimmed to 30 days, so long streaks survive.',
    type: 'feature',
  },
  {
    day: 27,
    date: '2026-07-05',
    title: 'Undo a delete',
    description:
      'Deleting a task now shows a brief toast with an Undo button; Cmd/Ctrl+Z works too. Undo puts the task back exactly where it was, with its notes, schedule, and completion history intact. Several deletes in a row can be walked back one by one. The window lasts about eight seconds, then the deletion becomes final as before.',
    type: 'feature',
  },
  {
    day: 28,
    date: '2026-07-10',
    title: 'Star what matters most',
    description:
      'Any task can be starred as important from its actions, and starred tasks float to the top of the list. Timed tasks keep their agenda order, so the star only reorders untimed ones. Focus mode marks a starred task as important. Stored data bumps to version 6 with the added optional field.',
    type: 'feature',
  },
  {
    day: 29,
    date: '2026-07-11',
    title: 'See what’s slipped past its time',
    description:
      'A timed task that’s still unfinished after its moment has passed now shows a quiet amber "25m late" hint, mirroring the emerald "in 25m" on the next task coming up. It updates with the clock and clears when the task is completed or rescheduled.',
    type: 'feature',
  },
  {
    day: 30,
    date: '2026-07-12',
    title: 'A calendar of what you got done',
    description:
      'The History page now opens with an activity calendar: one square per day for the last five weeks, shaded from light to dark by how many tasks were completed, with today outlined and a legend for the scale. It reads from the completion history the planner already keeps, so nothing is stored differently. Each square names its day and count on hover, and the weekly bars now share the same counting.',
    type: 'feature',
  },
  {
    day: 31,
    date: '2026-07-13',
    title: 'Break a task into steps',
    description:
      'A task can now hold a checklist of steps. Open one from a task’s actions ("Break into steps"), then add, check off, rename (double-click), or remove each step; the row shows a "2/3" count that turns green when every step is done. Steps don’t complete the task on their own — the task is still checked off as one thing. They ride along in exports and backups. Stored data bumps to version 7 with the added optional field.',
    type: 'feature',
  },
  {
    day: 32,
    date: '2026-07-14',
    title: 'A command menu, a keystroke away',
    description:
      'Press Cmd/Ctrl+K — or the new Commands button by the add box — to open a searchable menu of the app’s actions: add a task, enter or exit focus mode, toggle reminders, switch theme, bring carried-over tasks to today, export a backup, and open History or What’s new. Filter by typing; move with the arrow keys, Enter runs, Esc closes. Each command appears only when it applies, and every one is also reachable in the normal UI, so the menu is a shortcut rather than the only way. The header theme switcher and the menu now share one preference.',
    type: 'feature',
  },
  {
    day: 33,
    date: '2026-07-15',
    title: 'Step through your day by keyboard',
    description:
      'Today’s list can now be driven from the keyboard. Press j or k to move a selection through it — the arrow keys join in once you’re navigating — then Space or Enter to check the selected task off (or back on), and Backspace to remove it, with the usual undo. The selected row shows a ring and scrolls into view, and checking one off steps the selection to the next task still to do. It covers today’s tasks; carryovers and upcoming days keep their own actions. Mouse and touch are unchanged.',
    type: 'feature',
  },
  {
    day: 34,
    date: '2026-07-16',
    title: 'Repeat on the days you choose',
    description:
      'A routine can now recur on a specific set of weekdays — Monday, Wednesday, Friday, say — alongside the daily, weekdays, and weekly options. The repeat menu gained a day-of-week picker; the days commit when the menu closes, and clearing them all turns repeating off. The task’s row names the set ("Mon Wed Fri", or "Weekdays"/"Weekends" when it matches one). Like every routine, it shows up only on the days it’s due. Stored data bumps to version 8 with one added optional field; existing routines are untouched.',
    type: 'feature',
  },
  {
    day: 35,
    date: '2026-07-17',
    title: 'A note for each day',
    description:
      'A card on the home page holds an optional freeform note for the day — a place for the things a day leaves behind that aren’t tasks: how it went, a number to remember, a line worth keeping. Notes are kept per day in the browser under a new bed-daynotes key, separate from your tasks, and each day’s note shows again in History under that day. URLs in a note are clickable, like task notes.',
    type: 'feature',
  },
  {
    day: 36,
    date: '2026-07-18',
    title: 'Task names that never get squeezed out',
    description:
      'Reworked the task row into two tiers so the name always stays readable. Before, a task with a time, an estimate, and a "starts in" hint could crowd its own name down to a letter or nothing on a narrow phone. Now the name gets the full width of its line (with the time leading and a star trailing), and the quieter details — the countdown, an overdue "late" note, a streak, a repeat cadence, an estimate, step progress — sit on a second line beneath it and wrap instead of pushing on the name. Rows with no such details stay a single line. All actions and the layout are otherwise unchanged.',
    type: 'design',
  },
  {
    day: 37,
    date: '2026-07-19',
    title: 'A Someday list for tasks without a day',
    description:
      'Tasks can now be kept in a Someday list instead of on a specific day — a place to capture what you want to do eventually without committing to when. Add one with the new Someday option beside Today and Tomorrow on the add box, or park an existing task there from its schedule menu. Someday tasks wait in their own section, out of Today, carryovers, and the tab count; "Do today" or scheduling a day lifts one back into the plan. They ride along in exports and backups. Stored data bumps to version 9 with one added optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 38,
    date: '2026-07-20',
    title: 'Search across all your tasks',
    description:
      'The command menu (Cmd/Ctrl+K) now searches your tasks, not just its actions. Type a word and matching tasks appear under a Tasks group alongside any matching commands — each with a status dot (done or still to do) and a quiet label for where it lives: Today, the day it carries over from, a scheduled day, Someday, or a routine’s cadence. Both the task text and that label are searchable. Choosing a result closes the menu, scrolls the task into view, and flashes it briefly so your eye lands on it; the whole thing is keyboard-driven, and finished tasks show up too. Tasks only appear once there’s a query, so an empty menu stays a clean list of actions. No stored data changed.',
    type: 'feature',
  },
  {
    day: 39,
    date: '2026-07-21',
    title: 'Fold away what you’ve finished',
    description:
      'Today’s completed tasks can now be collapsed into a "Completed" summary row, so a day with a lot checked off keeps the work that’s left up top. A click on the row folds or unfolds them; finished tasks still sink below what’s active either way, and the choice is remembered across visits under a new bed-completed key. Revealing a finished task from search opens the section automatically, and folded tasks drop out of keyboard navigation. Default is unchanged — completed tasks show until you collapse them. No task data changed.',
    type: 'design',
  },
  {
    day: 40,
    date: '2026-07-22',
    title: 'Add several tasks at once',
    description:
      'The add box is now a text area, so a pasted list keeps its line breaks and Shift+Enter stacks more lines — each non-empty line becomes its own task. Every line still runs through quick-add parsing (so "gym every day" or "call Sam tomorrow" work per line) and honors the Today/Tomorrow/Someday toggle. Plain Enter still adds on every device, so single-task entry is unchanged; the box grows to fit what you type and shows how many tasks will be added once there is more than one line. No stored data changed.',
    type: 'feature',
  },
  {
    day: 41,
    date: '2026-07-23',
    title: 'Carried-over tasks show their real age',
    description:
      'Unfinished tasks from past days used to sit under one "From yesterday" heading regardless of how long they had actually been waiting. They are now grouped by the day each was meant for, most-recent first, with an honest label — "Yesterday", a weekday within the past week, or a date like "Wed, Jul 15" — so a task left over from last week no longer hides among yesterday’s. The layout mirrors the upcoming section. A "Bring all to today" action now sits on the section (shown once more than one is waiting), surfacing the bulk move that previously lived only in the command palette; each row keeps its own "Do today". No stored data changed.',
    type: 'design',
  },
  {
    day: 42,
    date: '2026-07-24',
    title: 'Group your tasks with #tags',
    description:
      'Add a #tag inside any task — "Email Sam #work", "Gym #health" — and it shows as a colored chip on the task. Tapping a chip filters the whole list to that tag; a bar names the filter and clears it (Esc does too), and Focus mode follows the filter. Tags are read from the task text itself, so they are added or removed just by editing the task, and nothing changes in how data is stored. The tab count, reminders, and the all-done celebration keep reading the full day, not the filtered slice.',
    type: 'feature',
  },
  {
    day: 43,
    date: '2026-07-25',
    title: 'Copy today’s plan as text',
    description:
      'A new action copies the day to the clipboard as a plain-text checklist — the date, then one line per task in the order shown, with times leading, estimates in parentheses, and a checked box for finished ones. It is meant for pasting into a standup note, a message, or a journal. Reach it from a clipboard button in the day header or from the command menu (Cmd/Ctrl+K); a brief toast confirms the copy. It reads the whole day, not a tag-filtered slice, and nothing about how data is stored changed.',
    type: 'feature',
  },
  {
    day: 44,
    date: '2026-07-26',
    title: 'A timer for Focus mode',
    description:
      'Focus mode now carries a session timer, so a task can be worked in a set block of time. A ring counts the block down with the time left in the middle; start, pause, resume, and reset from the controls beneath it, and pick a length (15, 25, or 50 minutes) — or the task’s own time estimate, when it has one, which is the default. When a block ends the ring settles into "Time’s up," and if the tab is in the background and notifications are already allowed, a quiet nudge fires. The timer is a working aid, not stored data: it resets when you switch to another task and starts fresh on reload, so nothing about how tasks are saved changed.',
    type: 'feature',
  },
  {
    day: 45,
    date: '2026-07-27',
    title: 'A key for the keyboard shortcuts',
    description:
      'Press ? anywhere to open a reference of the app’s keyboard shortcuts, grouped by what they do — getting around (the command menu, adding a task, this help, Escape), driving today’s list (j/k to move the selection, Space to complete, Backspace to delete), and editing (double-click a task, undo a delete). It’s also in the command menu as "Keyboard shortcuts" so it’s reachable without a keyboard, and Escape or a click outside closes it. An open menu or panel now fully owns the keyboard, so list shortcuts no longer fire behind it. No stored data changed.',
    type: 'feature',
  },
  {
    day: 46,
    date: '2026-07-28',
    title: 'See when today’s plan will wrap up',
    description:
      'The day’s time summary now projects a finish time. It adds up the estimated tasks you haven’t done yet, counts from the current time, and shows a "finish around 4:30 PM" — a quiet read on whether the day’s plan fits before the day is out. It appears once there’s unfinished estimated work, ticks with the clock, and reads "runs past midnight" when the plan won’t fit. It reads only today’s estimates, and nothing about how data is stored changed.',
    type: 'feature',
  },
  {
    day: 47,
    date: '2026-07-30',
    title: 'Block out a task with a time range',
    description:
      'Quick-add now reads a time range and turns it into a block: "Deep work 9-11am" becomes a 9 AM task with a 2h estimate, in one phrase. It accepts a shared meridiem ("9-11am"), one per end ("9am-1pm"), minutes ("9:30-10:30am"), and 24-hour times ("14:00-15:30"); a bare "read pages 9-11" is left alone, as single times already were. A timed task that carries an estimate now shows its window — "9 – 11 AM" — on its row, in the add preview, in Focus mode, and in History, instead of just the start. It reuses the existing time and estimate fields, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 48,
    date: '2026-07-31',
    title: 'A heads-up when two tasks overlap',
    description:
      'A timed task now shows a quiet amber "overlaps" flag when its time or block runs into another of today’s still-to-do tasks — a 10 AM call landing inside a 9–11 AM block, or two things booked for the same moment. Hovering the flag names the clash and its time. Back-to-back blocks that only touch (9–11, then 11–12) don’t flag, and a bare time counts as a single minute so same-time collisions still register. It reads the whole day, not a tag-filtered slice, and reuses the existing time and estimate fields, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 49,
    date: '2026-08-01',
    title: 'A head start on reminders',
    description:
      'Reminders can now fire a few minutes before a timed task instead of only as it begins. When reminders are on, a small control under the day header sets the lead — at the time, or 5, 10, or 15 minutes early — and the notification says how soon the task starts. The choice is kept in the browser under a new bed-reminder-lead key; nothing about how tasks are stored changed, and reminders still only fire while the tab is open.',
    type: 'feature',
  },
  {
    day: 50,
    date: '2026-08-02',
    title: 'Work a task’s steps in Focus mode',
    description:
      'Focus mode now shows a task’s steps beneath it, each checkable in place, so a multi-step task can be worked through without leaving focus. A count reads how many are done, and the steps stay in sync with the task’s row — checking one here or there is the same step. It appears only when the task has steps; adding, renaming, and removing them still happens in the main list. No stored data changed.',
    type: 'feature',
  },
  {
    day: 51,
    date: '2026-08-03',
    title: 'Room for the full task title',
    description:
      'On a mouse, a task row’s quick-action buttons (star, repeat, schedule, estimate, note, steps, edit) used to reserve their horizontal space even while hidden, squeezing the title into a narrow strip — so a normal entry like “Draft the quarterly planning doc” was clipped to a few words with the rest of the row sitting empty. Those buttons now live in a cluster that collapses to nothing at rest and slides open only when the row is hovered, a button inside takes keyboard focus, or one of its menus is open, so the title keeps the row’s full width. Touch screens are unchanged — the actions were already tucked behind the ellipsis menu there. No stored data changed.',
    type: 'fix',
  },
  {
    day: 52,
    date: '2026-08-04',
    title: 'Tasks that repeat every month',
    description:
      'Routines can now recur monthly, alongside daily, weekdays, weekly, and specific weekdays. A monthly task returns on the same day-of-month it was created — pick Monthly from the repeat menu, or type "monthly"/"every month" when adding ("Pay rent monthly"). Months too short for that day (a task set for the 31st) fall to the month’s last day, so it still fires once every month. The row names the cadence, and its streak counts by months. Stored data bumps to version 10 with the new repeat value; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 53,
    date: '2026-08-05',
    title: 'Send the rest of today to tomorrow',
    description:
      'A one-tap action moves today’s still-to-do tasks to tomorrow at once, so what you won’t get to now is planned as tomorrow’s work instead of nagging the next morning as an overdue carryover. It sits below today’s list once two or more tasks are left, and in the command menu (Cmd/Ctrl+K). It complements the per-task "Move to tomorrow" with the bulk form. Routines recur on their own schedule and are left alone; each moved task keeps its time, estimate, notes, and steps. No stored data changed.',
    type: 'feature',
  },
  {
    day: 54,
    date: '2026-08-06',
    title: 'A daily streak for showing up',
    description:
      'The "This week" card now shows how many days in a row you’ve completed at least one task. Today is a grace day — an unfinished today doesn’t break a run, and finishing something extends it — and the count reads from the completion history the week bars and calendar already keep, so both one-off tasks and routines feed it. It appears once a run reaches two days and uses the same flame the per-routine streaks do. No stored data changed.',
    type: 'feature',
  },
  {
    day: 55,
    date: '2026-08-07',
    title: 'Your last 30 days, at a glance',
    description:
      'The History page opens with a short summary of the last 30 days: tasks done, how many days had at least one thing completed, the weekday you finish the most on, and the longest run of days in a row. The activity calendar below still shows the day-by-day shape; the summary just reads the same completion history back as a few plain numbers, replacing the single "N tasks completed" line. Nothing is stored differently.',
    type: 'feature',
  },
  {
    day: 56,
    date: '2026-08-08',
    title: 'Your day on a timeline',
    description:
      'Today now opens with a compact timeline above the list: each timed task is a block, sized to its estimate and placed by its start time, with the gaps between blocks left as free time and a live marker for the current moment — so how full the day is, and where the openings are, reads at a glance. Tapping a block jumps to that task in the list. It appears once at least two tasks have a time of day, reads the whole day (a tag filter narrows the list, not the timeline), and sits under the "planned today" summary. Finished blocks are green and starred ones amber, matching the rest of the app. No stored data changed.',
    type: 'feature',
  },
  {
    day: 57,
    date: '2026-08-09',
    title: 'Reorder tasks from the keyboard',
    description:
      'Today’s list can now be reordered without a pointer. With a task selected (j/k), press Shift+J or Shift+K to move it down or up — the keyboard counterpart to dragging, which was mouse- and touch-only. It moves a task within its manual group (untimed, still-to-do, same priority — the same tasks dragging reorders), so the timed agenda keeps its chronological order and finished tasks keep their place; the selection rides along with the task as it shifts. The new keys are listed in the shortcuts panel (?). No stored data changed.',
    type: 'feature',
  },
  {
    day: 58,
    date: '2026-08-10',
    title: 'Duplicate a task',
    description:
      'A task can now be duplicated from its actions — the hover icons on a mouse, the ellipsis menu on touch. The copy drops in right below the original, in the same section, carrying its text and tags, note, time, estimate, star, and repeat cadence, so a near-identical task (or a fork of a routine) takes one tap instead of retyping. The copy starts clean: not done, no completion history, and any steps reset to unchecked. It flashes briefly where it lands. No stored data changed.',
    type: 'feature',
  },
  {
    day: 59,
    date: '2026-08-11',
    title: 'Filter the day by tag, in one tap',
    description:
      'A tag bar now sits above the day: every tag in play, each with how many tasks carry it, and a leading "All". Tapping one slices the whole board — today, carryovers, upcoming, and Someday — to that context; tapping it again, or "All", clears it. Until now a filter could only be started by finding a task already wearing a tag and clicking its chip, so a context whose tasks were all finished, folded away, or on another day was unreachable. Tapping a chip switches contexts directly, and the bar appears once there are two or more tags. Tags are still read from task text, so nothing is stored differently; the row chips, Esc-to-clear, and the existing filter indicator all keep working.',
    type: 'feature',
  },
  {
    day: 60,
    date: '2026-08-12',
    title: 'Reorder tasks on a touch screen',
    description:
      'Reordering today’s tasks reached a touch screen. Until now the manual order could only be changed by dragging the grip handle (which needs a mouse) or with Shift+J/Shift+K (which needs a keyboard), so on a phone or tablet there was no way to do it at all. A task’s actions menu — the ellipsis on touch — now offers "Move up" and "Move down", shown only for the untimed, still-to-do tasks that drag and the keyboard already reorder, and only in a direction that would actually move it. The menu stays open between moves so a task can be nudged several places in a row. It reorders within the same manual group as before (timed tasks keep their chronological order, finished ones their place), and nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 61,
    date: '2026-08-13',
    title: 'Take a rest day from a routine',
    description:
      'A repeating task can now be skipped for today from its actions (the hover icons on a mouse, the ellipsis menu on touch) — a rest day. A skipped routine steps out of today’s list, its done count, the timeline, and any reminders, and waits in a "Resting today" section with a one-tap Resume that puts it back exactly where it was. A rest day counts as neither done nor missed, so it bridges the routine’s streak rather than breaking it — a deliberate day off no longer costs a run, and the best-ever streak counts the same way. Stored data bumps to version 11 with an added optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 62,
    date: '2026-08-14',
    title: 'The week ahead',
    description:
      'A new page lays out the next seven days at once, so planning ahead no longer means scrolling past today. Each day is a card showing what falls on it — one-off tasks scheduled for that day and any routines due — with times, estimates, tags, and a slim meter that reads each day’s load against the busiest one, so a lopsided week is visible at a glance. Today’s card also gathers the tasks carried over from earlier days. Every card has its own quick-add: type a task under any day to place it there, with the same inline parsing the home box uses (a time like "9am", a block like "9–11am", or "every day" to make it repeat). One-off tasks can be removed from here; routines are managed from their row on the home page. It reads and writes the tasks already stored — nothing about how data is saved changed. Reachable from a "Week" link in the header and the command menu (Cmd/Ctrl+K).',
    type: 'feature',
  },
  {
    day: 63,
    date: '2026-08-15',
    title: 'All your routines in one place',
    description:
      'A new Routines page gathers every repeating task, so your habits are visible even on days they aren’t due — until now a routine only showed up on the home page when it was scheduled for that day. Each one lists its cadence, current streak, best-ever run, and when it’s next due, alongside a strip of dots for its recent due days: kept, rested, or missed at a glance. Today’s due routines can be checked off right from the page (the same per-day completion the home page records), and a rest day can be resumed here too. Rows sort with the ones still waiting on you today first, then by streak. It reads and writes the tasks already stored — nothing about how data is saved changed. Reachable from a "Routines" link in the header and the command menu (Cmd/Ctrl+K).',
    type: 'feature',
  },
  {
    day: 64,
    date: '2026-08-16',
    title: 'Repeat every few days',
    description:
      'Routines can now recur every N days — every other day, every 3 days, every 10 — counting from the day the task was created, alongside daily, weekdays, weekly, specific weekdays, and monthly. Pick it from the repeat menu (a stepper under "Every few days"), or type it when adding a task: "Workout every other day", "Water plants every 3 days". It fills the gap between daily and weekly for the habits that fall on their own rhythm rather than fixed weekdays. The cadence shows on the task row and the Routines page, and its streak counts by that rhythm like every other routine. Stored data bumps to version 12 with the new repeat value and one optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 65,
    date: '2026-08-18',
    title: 'Schedule a task by its date',
    description:
      'Quick-add now understands a calendar date at the end of a task, so planning further out no longer means opening the week view or counting days. Type "Dentist Aug 20", "Renew passport Dec 1", "Wedding 3rd of December", or "Pick up order 20 Aug" and the task lands on that day; a date that has already passed this year rolls to next year, the way naming a weekday already points ahead. "In 2 weeks" joins the existing "in 3 days" and "next week". A month name is required, so a bare number like "Read pages 9-11" is never mistaken for a date, and an impossible day like "Feb 30" stays part of the title. It reads alongside the time, estimate, and repeat phrases already parsed, so "Call Sam Aug 20 at 2pm" sets both the day and the time, and the same parsing powers the week page. Nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 66,
    date: '2026-08-19',
    title: 'Tags no longer hide a task’s schedule',
    description:
      'Quick-add reads a time, estimate, date, or repeat even when a #tag is written after it, so a natural entry like "Standup 10am #work", "Gym 6pm every day #health", or "Write proposal 90m #work" now sets the time (or routine, or estimate) and keeps the tag. Before, a hashtag at the end of the line sat between the parser and the schedule phrase, so the whole phrase was left as literal text — the task got no time chip and a routine never started repeating. Tags anywhere in the line are set aside while the trailing schedule is read, then put back in their original order; a task typed as just "#tag" still stays a plain title. Nothing about how tasks are stored changed.',
    type: 'fix',
  },
  {
    day: 67,
    date: '2026-08-20',
    title: 'Send today’s schedule to your calendar',
    description:
      'Today’s timed tasks can now be handed to a real calendar. A new calendar action — in the today header next to Copy plan, and in the command menu (Cmd/Ctrl+K) as "Add today’s schedule to calendar" — downloads a standard .ics file that opens in Google Calendar, Apple Calendar, Outlook, or anything that reads iCalendar. It fills the one gap the in-app reminders leave: those only fire while this tab is open, whereas each exported event carries an alarm at its start, so your calendar nudges your phone even when the planner is closed. A task with an estimate becomes a block of that length; a bare time becomes a 30-minute event. Times are written as floating local times, so a 9 AM task stays 9 AM wherever it opens; #tags become the event’s categories and a task’s note becomes its description. Only still-to-do timed tasks are included — untimed to-dos and finished tasks are left out. The file is built in your browser and nothing is sent anywhere; how tasks are stored didn’t change.',
    type: 'feature',
  },
  {
    day: 68,
    date: '2026-08-21',
    title: 'Say a time in words',
    description:
      'Quick-add now reads a named time of day the same way it already reads "9am" or "14:00", so the words people actually type set a time. "Lunch noon", "Meds midnight", "Call mom tonight", "Standup this morning", "Gym this evening", "Review notes afternoon" each land the task at a round hour — noon at 12 PM, midnight at 12 AM, morning at 9 AM, afternoon at 2 PM, evening at 6 PM, night or tonight at 9 PM. Only a trailing phrase is read, and only when a title is left in front of it, so a one-word task like "Morning" or a mid-sentence "the morning briefing" stays literal. The recognized time shows in the add preview before you commit, and the time menu can nudge it after. It stacks with the rest of quick-add, so "Dentist Aug 25 morning", "Lunch noon 45m", and "Standup noon #work" all read the day, estimate, or tag alongside the time. Nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 69,
    date: '2026-08-22',
    title: 'Give a task a deadline',
    description:
      'A task can now carry a due date — when it needs to be done by — kept separate from the day it sits on. Type it in quick-add after the word "due": "Submit report due Friday", "Renew passport due Dec 1", "Pay invoice due tomorrow", "File taxes due today", "Call Sam due in 3 days". Or set it from a task\'s schedule menu, under "Due by", where a "Clear due date" option removes it. A "due" chip then shows on the row: quiet while the deadline is days out ("due Fri", "due Sep 1"), amber the day before and the day of ("due tomorrow", "due today"), and rose once it has passed ("overdue"). Because an unfinished one-off carries into the next day, the chip counts itself down without any nudging. The deadline is only a heads-up — it never changes which day a task appears on, so "Submit report due Friday" stays on today, while a plain "Dentist Aug 20" still schedules the task onto that day as before. It reads alongside the time, estimate, tag, and repeat phrases already parsed. Stored data bumps to version 13 with one new optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 70,
    date: '2026-08-23',
    title: 'Reuse a tag in a tap',
    description:
      'While you\'re composing a task, the add box now offers the tags you\'ve already used as small chips beneath it — tap one to drop it into the task instead of retyping it from memory. They\'re sorted by how often you use each, capped at eight, and a tag already in the draft steps out of the row. Because the spelling comes from the chip, a stray "#wrok" no longer splinters a filter away from "#work". The chips appear only while the box is focused and holds a single line, so a resting box and a pasted brain dump stay uncluttered, and a first-ever task shows nothing since there\'s nothing to suggest yet. Tags are still read from the task text, so nothing about how data is stored changed.',
    type: 'feature',
  },
  {
    day: 71,
    date: '2026-08-24',
    title: 'See what’s coming due',
    description:
      'A task with a deadline that isn’t sitting in today’s list — one parked in Someday, scheduled for a later day, or carried over from a past one — now shows in a "Coming due" panel at the top of the day instead of only on its own row further down. It gathers the ones that are overdue or due within a day, sorts them earliest-deadline-first, and notes where each lives and how its deadline reads ("overdue", "due today", "due tomorrow"); overdue items are marked in rose, ones due soon in amber. Tapping a row jumps to the task and flashes it. The panel only appears when something is in that window, so a day with nothing looming stays uncluttered, and today’s own tasks are left out since they already sit at the top with their due chip. It reads deadlines already stored on tasks, so nothing about how data is stored changed.',
    type: 'feature',
  },
  {
    day: 72,
    date: '2026-08-25',
    title: 'Star a task as you add it',
    description:
      'Quick-add now reads a trailing "!" as an importance flag, so a task can be starred the moment it\'s captured instead of opening its menu afterward — handy on a phone. End the line with "!" (or "!!") set off by a space: "Call the bank !", "Submit report tomorrow 2pm !". The recognized star shows in the add preview as an "Important" chip before you commit, and the task lands already starred — floating to the top of the day like any other important task. The space in front of the bang is the whole guard: an ordinary exclamation with no space before it ("Ship it!", "We did it!!") stays literal, and a lone "!" stays its own task. It stacks with the day, time, estimate, tag, due, and repeat phrases already parsed, and reads them even when the "!" is written last. Nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 73,
    date: '2026-08-26',
    title: 'See what you can type',
    description:
      'The add box has quietly grown to understand a lot of trailing phrases — "tomorrow" or "Friday" or "Aug 20" to pick a day, "9am" or "noon" or "9–11am" for a time, "30m" for how long, "due Friday" for a deadline, "every day" or "weekdays" or "every 3 days" to repeat, "#work" to tag, and a trailing "!" to mark it important — and they all stack in any order. None of that was written down where you type, so a "What you can type" line now sits under the add box: tap it and a small reference opens, grouped by what each phrase sets, each with an example you could type verbatim, and a note that they combine ("Report tomorrow 2pm 30m #work !" reads all of it at once). It is a plain disclosure — no hover, no modal, closes on tap again or Esc — and nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 74,
    date: '2026-08-27',
    title: 'A recap when your day is done',
    description:
      'Checking off the last task of the day now shows a short recap in place of the plain "all done" line: how many tasks you finished, the time you had planned (when tasks carried estimates), and your current run of days completing something — each shown only when it has a real number. A "Plan tomorrow" button sits below it, setting the add box to Tomorrow and dropping the cursor there, so the natural next step is one tap away. It reads the completion history and estimates the planner already keeps; nothing about how tasks are stored changed, and the confetti burst is unchanged.',
    type: 'design',
  },
  {
    day: 75,
    date: '2026-08-28',
    title: 'Your streak, visible all day',
    description:
      'The daily streak — how many days in a row you\'ve finished at least one task — now sits quietly in the header beside the date, not only in the end-of-day recap. So the run you\'re keeping is visible the moment you open the app, when it can still nudge you to add and finish something today, rather than only once everything\'s already checked off. It appears once the run is real (two days or more), stays out of the way otherwise, and tapping it opens History and its activity calendar. Today counts as a grace day, so an unfinished morning never drops the streak early. It reads the completion history the recap and calendar already keep; nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 76,
    date: '2026-08-29',
    title: 'Search your history',
    description:
      'The History page now has a search box: type a word and it filters the completed tasks below to the ones that match, grouped by the day they were finished, with a count of how many tasks across how many days. It answers the "when did I last do this?" questions — the gym, an invoice, a call — without scrolling the whole 30 days. Matches are highlighted in each result, the match runs over the task text and its #tags, and clearing the box (or pressing Escape) brings back the summary, calendar, and streaks. It reads the completion history the page already shows; nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 77,
    date: '2026-08-30',
    title: 'Use it offline',
    description:
      'The planner now works with no connection. It was already installable and local-first — tasks live in the browser and nothing is sent anywhere — but opening it still needed the network, so an installed app on a plane or in a dead zone met a blank screen. A service worker caches the app shell and its assets on first visit, then serves them offline: the home, week, routines, history, and changelog pages all open and run without a connection. Online visits still load the freshest build (so each day\'s update arrives as before), and nothing about how tasks are stored changed. Registered only in production, so development is unaffected.',
    type: 'feature',
  },
  {
    day: 78,
    date: '2026-08-31',
    title: 'See the month ahead',
    description:
      'A new Month page lays out the whole month on a calendar, filling the gap between the day and the seven-day week views — so tasks scheduled weeks out and deadlines further off are finally visible somewhere instead of only on their own row when the day arrives. Each day cell carries small dots for what falls on it: scheduled one-off tasks, routines due, important (starred) tasks, and a ringed marker for any deadline landing that day. Tap a day to see everything on it below the grid — with times, tags, estimates, repeat cadence, and how each deadline reads — and drop a new task straight onto it with the same inline parsing the home box uses (a time, a block, "every day" to repeat, "due Friday" for a deadline). Move between months with the arrows, and a Today button jumps back. It reads and writes the tasks already stored, so nothing about how data is saved changed. Reachable from a "Month" link in the header, the command menu (Cmd/Ctrl+K), and the week view, and it opens offline like the other pages.',
    type: 'feature',
  },
  {
    day: 79,
    date: '2026-09-01',
    title: 'Name your focus for the day',
    description:
      'A single line at the top of the day holds the one thing you most want to get done — set it in the morning and it stays in view while you work, above the list rather than lost inside it. It is the forward-looking counterpart to the day note at the bottom, which catches what a day leaves behind once it is over. Tap "Set today’s focus" to write it, edit or clear it any time; it is one line, kept per day in the browser under a new bed-dayfocus key, separate from your tasks, so nothing about how tasks are stored changed. It is held back in focus mode, where a single task is already the whole view.',
    type: 'feature',
  },
  {
    day: 80,
    date: '2026-09-02',
    title: 'Reuse a task you’ve typed before',
    description:
      'As you type in the add box, the tasks you’ve entered before now surface as suggestions, so a task you add often — "Standup", "Walk the dog", "Email the team #work" — is one tap to bring back instead of retyping it. Matches are drawn from the text already stored on your tasks (so any #tags come along), ranked by how often and how recently each has been used, with prefix matches leading and the typed part highlighted. Picking one drops it into the box rather than adding it outright, so a time or estimate can still follow and the quick-add preview confirms it first; the arrow keys move through the list, Enter takes the highlighted one, and Escape dismisses it. It only appears while you’re composing a single line, so a pasted brain dump and the resting box stay uncluttered, and plain Enter still adds when nothing is highlighted — the type-and-add flow is unchanged. Tasks are still read from their stored text, so nothing about how data is saved changed.',
    type: 'feature',
  },
  {
    day: 81,
    date: '2026-09-03',
    title: 'Plan into your open time',
    description:
      'The day timeline already drew the open stretches between your timed tasks; those gaps are now tappable. Tap one and the add box opens with that start time set, so the next task lands in the slot you picked — a way to plan around fixed blocks without reaching for the time menu. A slot only appears where the open stretch is at least half an hour and still ahead of now, and its start snaps to a clean five minutes; a quiet "+" marks it, with the time showing on hover or focus. A green "Planning at 3:30 PM" chip by the add box confirms the time and clears it, and a time or day typed into the task still wins over the slot, so nothing is forced. The timeline (and so this) shows once two tasks have a time of day. It reuses the time already stored on tasks — nothing about how data is saved changed.',
    type: 'feature',
  },
  {
    day: 82,
    date: '2026-09-04',
    title: 'Print today’s plan',
    description:
      'Today’s plan can now be printed as a clean paper sheet — to pin up, tuck in a notebook, or cross off by hand. A printer action sits in the day header beside Copy plan and the calendar export, and in the command menu (Cmd/Ctrl+K) as "Print today’s plan". The printout is just the day: the date, the day’s focus if one is set, today’s tasks (with times, blocks, estimates, tags, notes, and steps) and anything carried over from earlier, then the day note and a few ruled lines to write on. It drops the app’s chrome and dark background so what prints is the sheet alone — checkboxes drawn so they survive a black-and-white printer, finished tasks checked and struck through. It reads the full day, not a tag-filtered slice, and nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 83,
    date: '2026-09-05',
    title: 'A more satisfying check-off',
    description:
      'Checking a task off is the thing you do most in the app, so it now has a little life to it: the circle gives a small press as you tap, the checkmark strokes itself in rather than blinking on, and the circle pops once as it fills. It stays quick and quiet — a detail, not a show — and plays only on the check you just made, so a page of already-finished tasks doesn’t all pop when it loads. It honors reduced-motion (the color fill, which carries the meaning, stays; the movement drops), and the same press feedback now applies to a task’s steps. No stored data changed.',
    type: 'design',
  },
  {
    day: 84,
    date: '2026-09-06',
    title: 'Set a wrap-up time for the day',
    description:
      'You can now give today a wrap-up time — the hour you want the day to wind down, whether that’s the end of work, screens off, or bed. A quiet line under the day reads the plan against it: how long is left until then, and, once tasks carry time estimates, whether the still-to-do work fits with time to spare or runs over. It pairs with the existing "finish around" projection — that guesses when you’ll finish, this is the time you’re aiming to be done by — and turns the two into an at-a-glance "1h 10m to spare" or "25m over". Set it from a small picker (a time field plus one-tap presets), change or clear it any time; it appears only when there’s still-to-do work and steps aside once the day is fully done. The time is kept per day in the browser under a new bed-daytarget key, separate from your tasks, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 85,
    date: '2026-09-07',
    title: 'Read the clock the way you do',
    description:
      'Times can now show on a 24-hour clock as well as the 12-hour one the app has always used — so "2:30 PM" reads as "14:30" for the much of the world that thinks in 24-hour time. A "12h / 24h" switch sits in the header beside the theme control, and it is also in the command menu (Cmd/Ctrl+K) as "Use 24-hour time". The choice applies everywhere a time appears — task rows and their blocks, the day timeline and its "now" line, the wrap-up and finish-around lines, Focus mode, the week, month, and history views, the printed sheet, a copied plan, and the reminder notifications. It is a display choice only: nothing about how tasks are stored changed, and it is kept per browser under a new bed-timeformat key. Times render in 12-hour on first paint and switch just after load if you prefer 24-hour, the same way the theme is applied, so there is no mismatch.',
    type: 'feature',
  },
  {
    day: 86,
    date: '2026-09-08',
    title: 'See the task you’re in right now',
    description:
      'A timed task that carries a block of time — "Deep work 9–11am" — now reads as happening now while you’re inside it, with a live "40m left" and a quiet pulsing dot, instead of being flagged "late" the moment it started. It fills the gap between the "in 25m" hint on the next task coming up and the "25m late" on one whose time has passed: a block moves through "in 25m" before it starts, "40m left" while it runs, and "late" only once its estimated end has gone by (counted from the end, not the start). A bare time with no estimate has no duration, so it still goes straight from up-next to late at its moment, unchanged. It reads the time and estimate already on the task, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 87,
    date: '2026-09-09',
    title: 'Schedule by how far off it is',
    description:
      'The add box now understands a relative time — "Call back in 30 min", "Leave in 2 hours", "in an hour", "in half an hour" — and turns it into a time of day: right now plus the offset, rounded to the nearest 5 minutes, previewed before you commit so the exact minute is no surprise. It sits alongside the clock times ("2pm") and named ones ("noon", "tonight") the box already read, and is distinct from the "in 3 days" that picks a future day (by its unit) and from a bare "30m" estimate (by the leading "in"). A phrase that would land past midnight is left in the title rather than dropped onto tomorrow. Because it resolves to an ordinary time, the task joins the day timeline and gets an in-tab reminder like any other timed task; nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 88,
    date: '2026-09-10',
    title: 'Tasks that repeat every year',
    description:
      'Routines can now recur yearly, alongside daily, weekdays, weekly, specific weekdays, monthly, and every-N-days — a home for the annual things a daily planner had nowhere to keep: a renewal, a checkup, an anniversary, taxes. A yearly task returns on the same month-and-day it was created (a Feb 29 anchor falls to Feb 28 in a non-leap year, so it still fires once a year); pick Yearly from the repeat menu, or type "yearly", "every year", or "annually" when adding ("Renew passport yearly"). The row names the cadence and reads the date it lands on in its tooltip, the Routines page names it too, and its streak counts by years. Stored data bumps to version 14 with the new repeat value; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 89,
    date: '2026-09-11',
    title: 'Add tasks straight into a tag',
    description:
      'While the day is filtered to a tag, new tasks you add now join that tag automatically — so working inside #work doesn\'t mean retyping #work on every line. A quiet "New tasks join #work" hint sits by the add box while a filter is on, and the tag is appended to each added task (a pasted brain dump gets it per line too). It only applies while a filter is active, and a #tag typed into the line still wins, so nothing is forced. Tags are still read from the task text, so nothing about how data is stored changed.',
    type: 'feature',
  },
  {
    day: 90,
    date: '2026-09-12',
    title: 'Pause a routine',
    description:
      'A routine can now be paused from the Routines page — a break taken without deleting the task or losing its streak. A paused routine steps out of every day, count, timeline, reminder, and the week and month views until you resume it; its history and streak stand, and resuming brings it back on its next due day with the break bridged (its paused days count as rest days, not misses), so a season off or a trip never breaks a run. The Routines page marks a paused one and offers Resume; a count in the header notes how many are paused. Stored data bumps to version 15 with one added optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 91,
    date: '2026-09-13',
    title: 'A weekly review',
    description:
      'A new page (reached from the "This week" strip, or "Review the week" in the command palette) that looks back at the week rather than a single day: tasks done, active days, and busiest day; a plain up/down comparison against the same stretch of last week; a Sunday–Saturday bar strip; and, for each routine due that week, how many of its days you kept ("5 of 7") with its current streak. It also notes what is still open and will carry into next week, and gives each week its own reflection note. Step back through past weeks with the arrows. Everything is derived from the completion history the planner already keeps; the reflection notes are stored under their own key (bed-weeknotes), so no task data changed.',
    type: 'feature',
  },
  {
    day: 92,
    date: '2026-09-14',
    title: 'Focus on the task you pick',
    description:
      'Focus mode always started with whatever led the list — the earliest timed task, or a starred one — so working on a different task first meant checking off or reordering everything ahead of it. A new "Focus on this" action, on any of today’s still-to-do tasks and carryovers (the hover icons on a mouse, the ellipsis menu on touch), enters focus mode with that task front and center instead. The rest of the queue follows in its usual order, and once the chosen task is finished or rescheduled away, focus carries on from the top as before. Entering focus from the header or the command menu still starts at the top. No stored data changed.',
    type: 'feature',
  },
  {
    day: 93,
    date: '2026-09-15',
    title: 'Type “someday” to capture it',
    description:
      'Quick-add now reads a trailing "someday" (or "one day") and parks the task in the Someday list — so an idea you want to keep without committing to a day is captured in one line, without reaching for the Today/Tomorrow/Someday toggle. "Learn guitar someday", "Read that book one day". The recognized capture shows in the add preview before you commit, and it stacks with the rest of quick-add, so "Repaint the fence someday #home" keeps the tag. A real day or recurrence typed alongside it wins, since a task with a day to sit on isn’t a backlog item, and a bare "someday" stays its own literal task. It reuses the existing someday flag, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 94,
    date: '2026-09-16',
    title: 'Say “this weekend” when you add a task',
    description:
      'Quick-add now recognizes a trailing "this weekend", "next weekend", "on the weekend", or a bare "weekend", alongside the weekday names and "next week" it already read. It schedules the task for Saturday, the day the weekend opens: "this weekend" is the one you’re in or heading toward (today when it already is Saturday or Sunday, otherwise the coming Saturday), and "next weekend" is a full week past that. The resolved day shows in the add preview before you commit, and it stacks with the rest of quick-add — "Fix the gutter this weekend #home 30m" keeps the tag and estimate, and "Submit taxes due weekend" reads the weekend as a deadline. A bare "weekend" and a phrase like "the weekend party" stay literal text. It resolves to an ordinary date, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 95,
    date: '2026-09-17',
    title: 'See the time you actually focus',
    description:
      'The Focus timer now keeps a record of the time it spends running on each task, so the plan’s estimates can be read against the time actually spent. While you work, a running "focused today" tally sits under the timer beside the task’s estimate. Back in the list, a task shows a quiet "focused 25m" chip once a minute is logged — emerald when it meets or passes its estimate — and the day’s time summary adds a "focused" total across the day. Time counts only while the timer runs: a pause stops it, and a reset still credits the work already done. It is kept per day in the browser under a new bed-focuslog key, separate from your tasks, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 96,
    date: '2026-09-18',
    title: 'Share something straight into your day',
    description:
      'The installed app is now a share target, so text or a link handed to it from another app’s share sheet becomes a task. The shared title, text, and page URL are folded into one line (overlapping pieces are dropped) and dropped into the add box, focused and ready, rather than added outright — so it can be edited or given a schedule phrase ("tomorrow", "9am") before it’s committed. The same works for any link that opens the app with title, text, or url query params, so a shortcut or bookmarklet can capture into it too. The params are stripped from the URL after they’re read, and, like everything else here, the capture stays on your device.',
    type: 'feature',
  },
  {
    day: 97,
    date: '2026-09-19',
    title: 'Log something you already did',
    description:
      'The add box now has a "Log as already done" action beside it: type what you did and it goes straight into today\'s finished list instead of the to-do list. It\'s for the work that wasn\'t on the plan but still counts, so the done count, the completed-task history, and streaks reflect what actually happened without the add-then-check two-step. The line is parsed the same way a normal add is — its tags, time of day, estimate, and "!" are kept — but any schedule it named (tomorrow, someday, or a repeat) is dropped, since a logged task has already happened and belongs to today. Cmd/Ctrl+Enter in the add box does the same, and a pasted multi-line list logs each line at once. Nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 98,
    date: '2026-09-20',
    title: 'The add box keeps an unsent task',
    description:
      'Whatever you have typed in the add box but not yet added is now kept, so a reload or a trip to another page and back no longer loses it — including a pasted or multi-line brain dump and the Today/Tomorrow/Someday it was being written for. The draft is stored in the browser under a new bed-draft key, separate from your tasks, and cleared the moment the task is added or logged; a task shared into the app still takes precedence on that load. Nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 99,
    date: '2026-09-21',
    title: 'Snooze a task to later today',
    description:
      'A task you can\'t get to right now can be pushed to a later slot in one tap, without opening the date and time pickers. A "Snooze" action on today\'s and carried-over tasks offers time-aware options — "In an hour", "This afternoon", "This evening", and "Tomorrow morning" — each showing the time it will land on. Options already past for today drop out as the day goes on, leaving "Tomorrow morning" as the fallback. Choosing one gives the task that time of day (so it slots into the agenda and timeline) and, for a carryover, pulls it onto today; the row flashes where it moved to. It reuses the existing day-and-time fields, so nothing about how tasks are stored changed. Reachable both from the hover actions and, on touch, from the task menu.',
    type: 'feature',
  },
  {
    day: 100,
    date: '2026-09-22',
    title: 'Give a routine an end date',
    description:
      'A repeating task can now be set to stop on a chosen day — a planned end, for the finite habits a daily planner had nowhere to keep: a medication course, a 30-day challenge, watering a neighbour’s plants until they’re back. Set it under "Ends on" in the repeat menu (and clear it with "No end date"); the row reads "until Sep 30", turning to "ended Sep 30" once past. After the end date the routine steps out of every day, count, timeline, reminder, and the week and month views — its history and streak stand, since they only ever read the days it was due. It differs from pausing (a break you resume): this is a fixed end. Stored data bumps to version 16 with one added optional field; existing tasks are untouched.',
    type: 'feature',
  },
  {
    day: 101,
    date: '2026-09-23',
    title: 'See a #tag across every day',
    description:
      'A new Tags page (in the header) gathers your #tags into lists. Until now a tag only sliced today; now each one shows everything still on it in one place — today\'s tasks, the days ahead, the Someday shelf, and any routines that carry it — so a context like #work or #errands reads as a project you can see whole. Busiest lists lead, and within each, what\'s on today\'s plate sits above the days to come and your standing routines. You can check off a task that\'s due now (an open one-off, or a routine due today) right from the list, exactly as the home page records it; a day-ahead or Someday task is shown for planning and completed on its own day. Anything with no tag collects in a quiet "No tag" list at the end. Tags still live inline in a task\'s text, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 102,
    date: '2026-09-24',
    title: 'Choose a color for a tag',
    description:
      'A tag can now be given a color you pick, instead of the one hashed from its name. On the Tags page, tap a tag\'s chip to open a small swatch picker — eleven colors, or "Auto" to go back to the default — and the choice tints that tag everywhere it appears: on every task row, in the filter bar, and in the week and month views. A tag you never touch keeps its hashed default, so nothing changes until you choose one. The colors live in their own bed-tagcolors key, separate from your tasks, so a task export or import doesn\'t carry them and the stored task shape is untouched.',
    type: 'feature',
  },
  {
    day: 103,
    date: '2026-09-25',
    title: 'Save a set of tasks as a list',
    description:
      'A "Lists" button by the add box (and a "Quick lists" entry in the command menu) opens a small manager for saved sets of tasks — a weekly-review checklist, a trip\'s packing list, the tasks a new project always needs. Name a set once, then add the whole thing to your day in one tap; each saved list also gets its own "Add … to today" command. You can build a list from scratch (a name plus one task per line) or save today\'s remaining tasks as a list, and edit or remove any list later. A list\'s lines run through the same quick-add parsing the add box uses, so a line can still carry a #tag, a time, an estimate, a "!", or a day like "tomorrow" — and a repeat phrase makes a routine. Lists differ from routines (a task that recurs on its own) and from reusing a single past task: they\'re a set you add together, on demand. They live in their own bed-lists key, separate from your tasks, so a task export or import doesn\'t carry them and the stored task shape is untouched.',
    type: 'feature',
  },
  {
    day: 104,
    date: '2026-09-26',
    title: 'See when you finished each task',
    description:
      'Checking a task off now records the time of day you finished it, not just the date. On the History page each completed task shows a quiet "done at" time, and each day is ordered by when things were actually finished — where a task carries no recorded finish time, its planned time of day still orders it, so a day reads chronologically either way. It applies to one-off tasks and to routines (each day a routine is done keeps its own finish time). The times are stored alongside the existing completion record, so streaks, counts, and the activity calendar are unchanged; tasks finished before this update simply carry no time. The stored shape adds two optional fields (planner version 16 to 17), and older saved data loads unchanged.',
    type: 'feature',
  },
  {
    day: 105,
    date: '2026-09-27',
    title: 'Finish a #tag as you type',
    description:
      'The add box now completes a #tag inline. Start typing one — "Email Sam #wo" — and the tags you already use that it could become appear right under the box, most-used first, each with a count of how many tasks already wear it; a bare "#" lists them all. Enter or Tab takes the highlighted tag (the arrow keys move the highlight, and a tap still works), swapping the half-typed "#wo" for the full "#work " so you can keep typing. It reads only the word at the end of the box, so editing mid-line never triggers it, and it steps aside for the "reuse a task you\'ve typed" suggestions when you\'re not on a tag. It complements the tap-a-tag chips below the box — the keyboard way to the same place — and, by steering you to a tag you\'ve spelled before, keeps a stray "#wrok" from quietly splitting a filter in two. Tags still live inline in the task text, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 106,
    date: '2026-09-28',
    title: 'Tap a link in a task',
    description:
      'A URL written into a task\'s title is now a link you can tap, not dead text you have to retype or copy out. It shows as a small chip with just the site\'s host — "github.com", "youtu.be" — so a long link no longer crowds the task off the row, and it opens in a new tab. Bare "www." links are recognized too, and trailing punctuation ("see example.com.") stays out of the link. This matches how task notes already turn URLs into links; the two now share the same link-reading code. Links in a title stay part of the task text, so nothing about how tasks are stored changed.',
    type: 'feature',
  },
  {
    day: 107,
    date: '2026-09-29',
    title: 'See where your day’s time goes',
    description:
      'The "about Xh planned today" line now breaks down by tag. Under it sits a slim stacked bar and a short legend: each estimated task\'s time is counted under its first #tag — or an "untagged" bucket — so the plan reads as "2h 45m of #work, 1h of #health, 25m of #personal" instead of one lump sum. Each segment uses the tag\'s own color (the one you chose, or its usual hashed tint), and the segments add up to the same total as the line above. It appears only when it says something the total doesn\'t — two or more buckets carrying time — and stays hidden otherwise, so a day with no estimates or a single context sees no change. It reads the tags already inline in your task text and needs no new stored data.',
    type: 'feature',
  },
  {
    day: 108,
    date: '2026-09-30',
    title: 'Swipe a task on a touch screen',
    description:
      'On a phone or tablet, a task row can now be swiped sideways. Swipe right to check it off (or to un-check a finished one); on a carried-over or Someday task, swiping right does what its "Do today" button does. Swipe left to move a one-off task to tomorrow, with an "Undo" in the toast that follows for a few seconds. The row slides with your finger over a colored strip naming the action, and only acts once it has travelled about a third of the way; letting go short of that puts it back. Vertical scrolling is unaffected, swipes that start on a step checklist or an input are ignored, and a mouse keeps drag-to-reorder as before. Routines, finished tasks, and tasks already set for a later day can\'t be swiped left. Every swipe has a tap equivalent, so nothing needs the gesture.',
    type: 'feature',
  },
  {
    day: 109,
    date: '2026-10-01',
    title: 'A tidier header',
    description:
      'The header on the main page is now two rows: the name with the 12h/24h and theme switches beside it, then a row of views (Today, Week, Month, Routines, Tags) with the current one highlighted. On a wide screen the name no longer wraps onto two lines. On a phone the views sit as five equal tabs with the icon above the label, so all of them fit without scrolling, and the tagline is hidden to save room.',
    type: 'design',
  },
  {
    day: 110,
    date: '2026-10-02',
    title: 'Undo a bulk move',
    description:
      '"Move N to tomorrow" and "Bring all to today" now show the same Undo toast a swiped task does: "Moved 4 tasks to tomorrow", with an Undo button for a few seconds afterward. Undo puts each task back on the day it came from. Cmd/Ctrl+Z works too, both for these and for a single swiped task, after any pending delete has been undone. The same applies when either action is run from the command menu. Previously a bulk move could only be reversed one task at a time.',
    type: 'feature',
  },
  {
    day: 111,
    date: '2026-10-04',
    title: 'Move a task between days in the week',
    description:
      'In the Week view, an unfinished one-off task can now be moved to another of the seven days. With a mouse, drag it onto another day; the day under the pointer is outlined while you hold it. On a touch screen or from the keyboard, use the new two-arrow button on the row, which opens a row of day buttons (Today, Tomorrow, Wed, Thu, ...); tap one to move it there. Moving a carried-over task off Today schedules it for that day instead. Routines and finished tasks stay where they are.',
    type: 'feature',
  },
  {
    day: 112,
    date: '2026-10-05',
    title: 'A finish time that respects your schedule',
    description:
      'The “finish around” estimate now keeps timed tasks at their set times and fits untimed estimated work into the free time around them, starting from now. Before, it added up every estimate as if the day ran straight through, so a plan with an evening appointment could say it would end in the morning. The wrap-up time’s “to spare” or “over” uses the same projection.',
    type: 'fix',
  },
  {
    day: 113,
    date: '2026-10-06',
    title: 'Repeat a few times a week',
    description:
      'A routine can now repeat a set number of times a week, on any days, from once to six. It shows on each day until that week’s count is met, then stays off until Sunday starts a new week; past days it wasn’t done on are not marked missed. The row shows progress (“1 of 3 this week”), and the streak counts weeks that met the count. Set it from the repeat menu under “A few times a week”, or type it in the add box: “Run 3x a week”, “Swim twice a week”, “Call home once a week”.',
    type: 'feature',
  },
  {
    day: 114,
    date: '2026-10-07',
    title: 'Rename a tag',
    description:
      'A tag can now be renamed from the Tags page. Tap its chip; under the colors is a Rename box. The new name replaces the tag in every task that carries it, finished ones included, and in saved quick lists, and the tag keeps its chosen color. If the new name is already a tag, the button reads Merge and the two become one; a task that had both keeps a single copy.',
    type: 'feature',
  },
  {
    day: 115,
    date: '2026-10-08',
    title: 'Finished tasks are kept for a year',
    description:
      'Finished one-off tasks were deleted from the browser 30 days after completion. They are now kept for 365 days. The History page still opens on the last 30 days, with a Show earlier button at the bottom that adds 30 days at a time, and its search covers the full year. Day headings from a previous year show the year. The daily streak was also limited by the old cutoff and can now count past 30 days. Tasks removed under the old rule cannot be recovered.',
    type: 'feature',
  },
  {
    day: 116,
    date: '2026-10-10',
    title: 'Today’s extra actions, in one labeled menu',
    description:
      'The four small icons beside today’s date (copy the plan, print it, add timed tasks to a calendar, reminders) are now in a single menu behind a “more” button, each with its name written out. Before, the icons were only explained by a tooltip on hover, which a touch screen never shows. Reminders shows On or Off in the menu. The menu works with arrow keys and Escape. On a narrow screen the date no longer wraps onto several lines, and the streak sits below it when there is no room beside it.',
    type: 'design',
  },
  {
    day: 117,
    date: '2026-10-11',
    title: 'Backups include your notes and lists',
    description:
      'Export used to save only tasks. The backup file now also holds day notes, week notes, each day’s focus line, wrap-up times, focused time, quick lists, and tag colors. Importing it fills in any of these that are missing in this browser and leaves existing ones as they are, the same way tasks merge. The message after an import lists what was added, such as “3 tasks and 2 day notes”. Theme, clock format, and reminder settings stay per device. Backups exported before today still import as before.',
    type: 'feature',
  },
  {
    day: 118,
    date: '2026-10-12',
    title: 'The focus line shows once again',
    description:
      'Since yesterday, the “Set today’s focus” row could repeat down the page after you added or checked off tasks. The cause was the focus line, the wrap-up time, and the day note sharing one internal key after the backup change. Each now has its own key, so the focus line appears once. No saved data was affected.',
    type: 'fix',
  },
  {
    day: 119,
    date: '2026-10-13',
    title: 'Task rows line up',
    description:
      'Tasks without a time had a hidden drag handle taking up space at the start of the row, so their checkbox and title sat further right than those of timed tasks, and further right than their own notes and steps. The handle now sits in the row’s left margin and still appears on hover with a mouse. Checkboxes, titles, notes, and steps line up in every row. Dragging works as before.',
    type: 'design',
  },
  {
    day: 120,
    date: '2026-10-14',
    title: 'Timeline blocks show their task',
    description:
      'Blocks on today’s timeline were plain gray shapes, and the only way to tell which task one stood for was a tooltip on hover or tapping it. A block wide enough to hold a few letters now shows the task’s title, cut short with an ellipsis when it does not fit. Blocks use lighter tinted fills with a darker left edge so the text reads in light and dark themes: green for done, amber for starred, gray for the rest. The hour labels under the bar no longer overlap at the right end, as “6 PM” and “7 PM” could on a phone.',
    type: 'design',
  },
  {
    day: 121,
    date: '2026-10-15',
    title: 'An Add button that stays in reach',
    description:
      'When the add box is scrolled out of view, an “Add task” button now sits in the bottom-right corner. Tapping it puts the cursor in the add box and scrolls it into view, so on a phone with a long list there is no need to scroll down to add something. The button is hidden while the add box is on screen, while any text field is being typed in, and while a message such as Undo is showing at the bottom.',
    type: 'feature',
  },
  {
    day: 122,
    date: '2026-10-16',
    title: '“Move to tomorrow” waits until 3 PM',
    description:
      'The “Move N to tomorrow” link under today’s list showed from the start of the day, offering to push the whole plan to tomorrow before any of it had begun. It now appears from 3 PM. At any hour, the same action is in the “More for today” menu (the three dots beside today’s count) and in the command menu, and it can still be undone.',
    type: 'design',
  },
  {
    day: 123,
    date: '2026-10-17',
    title: 'Long task names show in full',
    description:
      'A task name too long for one line was cut off with an ellipsis, and on a phone there was no way to read the rest without opening it to edit. Names now wrap onto as many lines as they need. The time and the star stay beside the first line. With a mouse in a narrow window, hovering a row used to squeeze its name to nothing to make room for the row’s action icons; when a row is too narrow for both, the icons are now behind the same “…” menu that touch screens use.',
    type: 'fix',
  },
  {
    day: 124,
    date: '2026-10-18',
    title: 'Move between views from any page',
    description:
      'The row of views (Today, Week, Month, Routines, Tags) was only at the top of Today. The Week, Month, Routines, Tags, History, and Review pages had a “Back to today” link instead, so going from Week to Month meant passing through Today. Every one of these pages now has the same header and view row, with the open view highlighted, and the 12h/24h clock toggle is available on all of them.',
    type: 'design',
  },
  {
    day: 125,
    date: '2026-10-19',
    title: 'Put the daily update card away',
    description:
      'The “What got better today” card sat above the plan on every visit, even after it had been read. It now has a close button, and opening it to read the entry also puts it away. It stays hidden until the next entry is added. The changelog is still linked at the bottom of Today and from the command menu.',
    type: 'design',
  },
  {
    day: 126,
    date: '2026-10-20',
    title: 'See when you last backed up',
    description:
      'Tasks are kept only in this browser, and the “Your data” card at the bottom of Today did not say whether a copy existed anywhere else. It now shows when this browser last saved a backup (“Last backup 12 days ago”), or “Not backed up yet” if it never has. The line turns amber once the last backup is 30 days old. Exporting, from the card or the command menu, also asks the browser to keep the site’s storage rather than clearing it on its own, which some browsers, Safari in particular, do for sites that go unvisited for a while. The date is kept under its own key (bed-lastbackup); task data is unchanged.',
    type: 'feature',
  },
  {
    day: 127,
    date: '2026-10-21',
    title: 'Send your tasks to another device',
    description:
      'The “Your data” card has a new “Send to a device” button. It makes a link that carries the same backup Export saves (tasks, notes, lists, and tag colors). On a phone or tablet it opens the share sheet; elsewhere it copies the link. Opening the link on another device shows what it holds and asks before adding anything. Tasks already there are left as they are, the same as Import. The data sits in the part of the link after the #, which browsers do not send to the server, and it is cleared from the address bar once read.',
    type: 'feature',
  },
  {
    day: 128,
    date: '2026-10-24',
    title: 'Drag a task along the timeline',
    description:
      'Blocks on Today’s timeline can now be dragged sideways to change when a task starts. The time snaps to 5 minutes and shows above the block while it moves. Dragging past either end extends the bar. A short tap still jumps to the task in the list. Finished tasks stay put. A toast confirms the new time and has an Undo button; Ctrl+Z also works. With the keyboard, focus a block and use the left and right arrows to move it 15 minutes, or an hour with Shift.',
    type: 'feature',
  },
  {
    day: 129,
    date: '2026-10-25',
    title: 'Timeline blocks no longer clipped',
    description:
      'On Today’s timeline, a task with a start time but no length, or one shorter than 20 minutes, is drawn as a 20-minute block. The bar’s span was measured to the task’s start rather than the end of that block, so when such a task was the last of the day (a 2 PM call, say) the bar ended at 2 PM and the block was cut down to a sliver at the right edge. The span now reaches the end of the drawn block, so the last task shows at full width with its title, and the bar ends on the next hour.',
    type: 'fix',
  },
  {
    day: 130,
    date: '2026-10-26',
    title: 'Say “for an hour” when you add a task',
    description:
      'Quick-add read “1h” or “30 min” at the end of a task as how long it takes, but not “for 1h”. The “for” was left on the title, and it also hid a time typed before it, so “Write report 9am for 1h” became a task called “Write report 9am for” with no time. A leading “for” is now read as part of the length, along with “for an hour”, “for half an hour”, and “1h and 30m”. That entry now becomes “Write report” at 9 AM, 1h long. Without the “for”, words like “an hour” stay in the title. “What you can type” lists the new form.',
    type: 'fix',
  },
  {
    day: 131,
    date: '2026-10-27',
    title: 'Change a task’s length on the timeline',
    description:
      'Blocks on Today’s timeline have a small handle on their right edge. Dragging it changes how long the task takes, snapped to 5 minutes, and the new range and length show above the block while it moves. A task with a start time but no length can be given one this way. A toast confirms the new range and has an Undo button; Ctrl+Z also works. With the keyboard, focus a block and press ] to make it 15 minutes longer or [ to make it 15 minutes shorter. Blocks too narrow to hold a handle and finished tasks are unchanged; their length can still be set from the task in the list.',
    type: 'feature',
  },
  {
    day: 132,
    date: '2026-10-28',
    title: 'Say “every Monday” when you add a task',
    description:
      'Quick-add read a weekday at the end of a task as a single day, so “Gym every Monday” became a one-off task called “Gym every” on the next Monday, and “Trash every Tue and Fri” landed on Friday with the rest left in the title. Naming weekdays after “every” or “each” now makes a routine on exactly those days, the same as picking them in the repeat menu. Lists can be written “Mon and Thu”, “Mon, Wed & Fri”, or “Tue/Thu”, and “on Mondays” or “on Mon and Thu” work too. All five weekdays become a Weekdays routine and all seven an every-day one. A single “on Friday” is still a day, not a routine. Adding from Week and Month reads the same phrases. “What you can type” lists the new form.',
    type: 'fix',
  },
  {
    day: 133,
    date: '2026-10-29',
    title: 'Say “by Friday” for a deadline',
    description:
      'Quick-add read a deadline only after the word “due”, so “Taxes by Friday” became a task called “Taxes by” placed on Friday instead of a deadline. “by” and “due by” before a date are now read the same as “due”: the task stays on today with a “due Fri” chip, and “by” is taken off the title. This works with any date the add box understands (“by tomorrow”, “by Apr 15”, “by today”, “by in 3 days”). After “stop”, “swing”, “drop”, “come”, “pop”, and similar words, “by” means a visit, so “Stop by Friday” still puts the task on Friday. “What you can type” lists the new form.',
    type: 'fix',
  },
  {
    day: 134,
    date: '2026-10-30',
    title: 'Start the week on Monday',
    description:
      'Weeks always began on Sunday. They now begin on the first day your browser’s language and region use, and a “Week starts Sun / Mon” switch under the Month calendar changes it; the command menu has the same choice. The setting applies to the Month grid, the History calendar, the weekly review, the weekday picker in the repeat menu, and the count for “times a week” routines. A weekly review note written before the change still shows on the week it was written for. Nothing in your saved tasks changes.',
    type: 'feature',
  },
  {
    day: 135,
    date: '2026-10-31',
    title: 'Edit a task the way you add one',
    description:
      'Editing a task’s title now reads the same phrases as the add box. Changing “Call dentist” to “Call dentist 3pm tomorrow” gives it a 3 PM time and moves it to tomorrow, instead of keeping those words in the title. Times, lengths, days, “someday”, deadlines (“by Fri”), repeats (“every Monday”), and a trailing “!” all work. While you edit, a line under the title shows what will be set. After saving, a toast names the change and has an Undo button; Ctrl+Z also works. A phrase is only read if the old title did not already say it, so fixing a typo in an older title leaves it as it was. A routine keeps its own days, so naming a day on one leaves the title as typed.',
    type: 'feature',
  },
  {
    day: 136,
    date: '2026-11-01',
    title: 'Repeat every other week',
    description:
      'Routines could repeat every N days but not every N weeks, so “Payroll every other Friday” became a one-off task called “Payroll every other” on the next Friday. The add box now reads “every other week”, “every 2 weeks” (up to 52), “biweekly”, “fortnightly”, and “every fortnight”, each with an optional “on Friday”, plus “every other Friday” and “every second Friday”. These make a routine that repeats that many weeks apart. When a weekday is named, the routine starts on the next one (today, if it is that day); otherwise it starts today. Routines a whole number of weeks apart (14 days or more) are labeled by week and weekday, such as “Every other Fri” or “Every 3 weeks on Tue”. Adding from Week and Month and editing a task title read the same phrases. “What you can type” lists the new form.',
    type: 'feature',
  },
  {
    day: 137,
    date: '2026-11-02',
    title: 'Repeat on the first Monday of the month',
    description:
      'Monthly routines could only repeat on a date, such as the 15th. They can now repeat on a weekday of the month instead: the first, second, third, fourth, or last Monday (or any other weekday). The add box reads “every first Thu”, “every last Friday of the month”, “the 2nd Tuesday of every month”, and “monthly on the last Fri”, and the routine starts on the next matching day. A bare “every second Friday” still means every other week. The repeat menu has a new choice under Monthly, named from the task’s day (for example “Monthly on 1st Mon”); a day in the last week of a month past the fourth week offers the last one. Rows, Week, Month, Tags, Routines, and search show the new label, and editing a title reads the same phrases. Saved data is now version 19; older data loads as before.',
    type: 'feature',
  },
  {
    day: 138,
    date: '2026-11-03',
    title: 'Type “at 6” or “3:30” for a time',
    description:
      'Quick-add read a time without AM or PM as a 24-hour time, so “Coffee 3:30” became a 3:30 AM task, and “Call mom at 6” was not read as a time at all. With the 12-hour clock, a time typed without AM or PM now reads 1 to 6 as PM, 7 to 11 as AM, and 12 as noon: “Coffee 3:30” is 3:30 PM and “Call mom at 6” is 6 PM. “at” followed by an hour (“at 6”, “at 14”) is now a time; a number without “at” (“Read chapter 3”) stays in the title. A leading zero (“03:30”) or an hour past 12 is kept as typed, and with the 24-hour clock setting every time is kept as typed. A trailing “today” was left on the title and hid a time before it, so “Call 3pm today” got no time; “today” next to a time or a length is now read and removed. A title that only ends in “today” is unchanged. Adding from Week and Month and editing a title read the same forms, and “What you can type” lists the new one.',
    type: 'fix',
  },
  {
    day: 139,
    date: '2026-11-04',
    title: 'Copy a standup update',
    description:
      'The day menu (the three dots by the done count) and the command menu have a new “Copy standup update” action. It copies two short lists to the clipboard: what you finished on the most recent earlier day with anything finished (headed “Yesterday”, or the weekday name, so a Monday picks up Friday), then today’s tasks in the order shown, with times where set and “(done)” on anything already finished. Tags are left out. The look-back covers the last two weeks; if nothing was finished in that time, only the Today list is copied. It reads the completion history the planner already keeps. No stored data changed.',
    type: 'feature',
  },
  {
    day: 140,
    date: '2026-11-05',
    title: 'Deadlines show in the week',
    description:
      'The Week view now lists deadlines on the day they fall. A day with a task due on it has a “Due this day” list naming each task and where it is planned (“planned today”, “planned Saturday”, “planned for Someday”), and the day’s header counts how many are due. Before, a day with only a deadline read “Nothing planned yet”. A task listed under a day now shows its own deadline on its row (“due Mon”), colored as it is on Today. Finished tasks and routines are left out. No stored data changed.',
    type: 'feature',
  },
  {
    day: 141,
    date: '2026-11-06',
    title: 'Say “on the 15th” for a day of the month',
    description:
      'The add box read a date only with a month name (“Aug 20”), so “Pay rent on the 1st” stayed a task named that, on today. It now reads “on the 15th”, “on 1st”, and “on the 3” as the next date with that day: this month if it has not passed, otherwise the next month that has it. “due the 15th” and “by the 1st” set a deadline the same way. “Celebrate the 4th” without “on” stays as typed. A routine now starts on a day typed with it, where before the day was dropped and the routine started today: “Rent monthly on the 1st”, “the 15th of every month”, and “every 15th” make a monthly routine on that date, “yearly on Mar 3” a yearly one, and “daily tomorrow” a daily one from tomorrow. The preview names the day (“Monthly on the 1st”). Adding from Week and Month and editing a title read the same phrases, and “What you can type” lists them. No stored data changed.',
    type: 'feature',
  },
  {
    day: 142,
    date: '2026-11-07',
    title: 'Say “tonight at 10” or “every morning”',
    description:
      'A part of the day said together with a clock time was misread: “Read tonight at 10” became a 10 AM task named “Read tonight”, and “Run tomorrow morning at 6” a 6 PM one. The add box now reads morning, afternoon, evening, night, and tonight next to a time in either order, removes them from the title, and uses them to settle a time typed without AM or PM: “tonight at 10” is 10 PM, “at 6 tomorrow morning” is 6 AM. A time with AM or PM is kept as typed. “every morning”, “each evening”, “every night”, and “nightly” used to leave “every” on the title and make a one-off task; they now make a daily routine at that time (9 AM, 6 PM, 9 PM unless a time is given), so “Meds every night at 10” repeats daily at 10 PM. “Standup every weekday morning” and “Gym every Monday evening” keep their days and take the time. “in the morning” is read as well. Adding from Week and Month and editing a title read the same phrases, and “What you can type” lists two of them. No stored data changed.',
    type: 'fix',
  },
  {
    day: 143,
    date: '2026-11-08',
    title: 'The week fits a wide screen',
    description:
      'On screens 1024px and wider, the Week page now uses the extra width: today runs across the top and the six days after it sit in pairs, two to a row, so the whole week shows with far less scrolling. Each day’s add box stays at the bottom of its card, so cards side by side keep them lined up. Phones and narrow windows keep the single column. Dragging a task to another day works the same in both layouts. No stored data changed.',
    type: 'design',
  },
  {
    day: 144,
    date: '2026-11-09',
    title: 'Do a finished task again',
    description:
      'Each finished one-off task on the History page now has an “Again” button. It adds a fresh copy of the task to today, keeping its title and tags, note, estimate, star, and steps (unchecked), and leaving off the time of day and deadline it had before. The row then reads “Added to today”. A task whose title matches one that is still open on today, a later day, or Someday reads “Planned” instead of offering a second copy. Routines are left out, since they already come back on their own. No stored data changed.',
    type: 'feature',
  },
  {
    day: 145,
    date: '2026-11-10',
    title: 'Say “end of the month” or “next month”',
    description:
      'The add box now reads more ways of naming a day. “end of the month” (or “end of month”) puts the task on the last day of this month, and “end of the week” on the coming Friday, or today on a Friday. “next month” puts it on the 1st of next month. “in a month” and “in 3 months” use the same date that many months on, moved back to the last day when the month is shorter. “in a week” works like “in 1 week”. “the day after tomorrow” used to land on tomorrow and leave “the day after” in the title; it now lands two days out. After “by” or “due” these set a deadline, so “Taxes by the end of the month” is due on the 30th. Adding from Week and Month and editing a title read the same phrases, and “What you can type” lists two of them. No stored data changed.',
    type: 'feature',
  },
  {
    day: 146,
    date: '2026-11-11',
    title: 'Timed task names fit on a phone',
    description:
      'On a narrow row, such as on a phone, a task’s time of day used to sit in front of its name, which left the name a thin column that wrapped over three lines. On a narrow row the time now starts the line of details under the name, and the name uses the full width. Tapping the time still opens the schedule menu. Wide rows look the same as before. No stored data changed.',
    type: 'design',
  },
  {
    day: 147,
    date: '2026-11-12',
    title: 'Check off today’s tasks from the week',
    description:
      'Tasks on the Today card in the Week view now have a checkbox, where they used to show only a dot. Checking one off there is the same as checking it off on the home page: a routine records today’s completion and its streak updates, and a one-off records the time it was finished. Tap again to un-check. Tasks on later days still show a dot, since those days are for planning. A task carried over from an earlier day and finished today now stays on the Today card, struck through, instead of disappearing. No stored data changed.',
    type: 'feature',
  },
  {
    day: 148,
    date: '2026-11-13',
    title: 'Check off a carried-over task where it is',
    description:
      'Tasks carried over from an earlier day now have a checkbox on the home page. Before, the only action on the left was "Do today", so finishing one took two taps: move it, then check it. "Do today" is still there, as a small button on the right of the row (an arrow on narrow screens). A carried-over task checked off today moves to today’s Completed list and counts toward today’s total; un-checking it puts it back under the day it came from. No stored data changed.',
    type: 'feature',
  },
  {
    day: 149,
    date: '2026-11-14',
    title: 'See what fits before your next task',
    description:
      'When the next timed task on today’s list is at least 10 minutes away, a line under the “now” marker gives the free time until it (“1h 50m free until 9 AM”) and lists up to three untimed tasks whose estimate fits in that time, from today and carried over. Starred tasks come first, then the nearest deadline, then list order. Tapping one opens Focus on that task. The line is hidden while a timed block is running, when no estimated task fits, and in focus mode. A tag filter narrows the list. No stored data changed.',
    type: 'feature',
  },
  {
    day: 150,
    date: '2026-11-15',
    title: 'Routines fold into one line in the week',
    description:
      'In the Week view, the days after today now list routines on a single line at the bottom of each card (name and time, separated by dots) instead of as full rows. Before, every daily routine repeated as its own row on all six cards, pushing that day’s one-off tasks and deadlines out of view. Hovering a routine shows how often it repeats. The Today card is unchanged, since routines are checked off there. Counts and load bars are unchanged. No stored data changed.',
    type: 'design',
  },
  {
    day: 151,
    date: '2026-11-16',
    title: 'Type a date like 11/20',
    description:
      'The add box now reads a date written in numbers at the end of a task: “Dentist 11/20”, “Party 1/2/27”, or “Trip 2026-12-24”. The slash form follows the order your browser’s language writes dates, so 3/4 is March 4 in the US and 3 April in the UK. Without a year, a date already past this year means next year. It works with “due” and “by” for deadlines (“Rent due 12/1”), with a time (“Dentist 11/20 at 3pm”), and when editing a task. An impossible or past date stays in the task name. “What you can type” lists the new form. No stored data changed.',
    type: 'feature',
  },
  {
    day: 152,
    date: '2026-11-17',
    title: 'Check off a task from its reminder',
    description:
      'Reminder notifications now have two buttons: Done, which checks the task off, and “Remind me in 10 min”, which sends the reminder again in ten minutes unless the task is finished or moved off today by then. Clicking the notification brings the planner forward and highlights the task. Reminders are now shown through the app’s service worker, so they also work in Chrome on Android, where they did not appear before. Tags are left out of the notification title. Buttons depend on the browser; where they are not supported, the notification works as before. No stored data changed.',
    type: 'feature',
  },
  {
    day: 153,
    date: '2026-11-18',
    title: 'Paste a checklist from anywhere',
    description:
      'A list pasted into the add box no longer keeps its list syntax in the task names. Leading bullets (“-”, “*”, “•”), numbers (“1.”, “2)”), and checkboxes (“[ ]”, “☐”) are removed. A checked item (“[x]”, “☑”) is added to today as already done. A heading above the list, such as “Monday” or “To do:”, is skipped. The text from “Copy today’s plan” reads back with its times and estimates, so “- [ ] 9 AM · Write report (1h)” becomes “Write report” at 9 AM for 1 hour. The count under the box shows how many tasks will be added and how many are already done. Lines without list markers are added as before. “What you can type” lists the new forms. No stored data changed.',
    type: 'feature',
  },
  {
    day: 154,
    date: '2026-11-19',
    title: 'Select several tasks at once',
    description:
      '“Select tasks” in the menu behind the three dots beside today’s count (or in the command menu) turns on selection mode. Tapping a task picks it instead of opening or checking it, and a bar at the bottom acts on every picked task at once: Done (or Not done, when all of them are finished), Tomorrow, Pick day, Someday, and Delete. “Select all” picks every task currently shown, so a tag filter or a folded Completed section narrows it; Ctrl+A does the same and Esc leaves selection mode. Routines can be checked off or deleted this way but keep their own schedule, so moves apply to one-off tasks only. Each bulk action shows a toast with Undo (or Ctrl+Z) that restores every affected task as it was. No stored data changed.',
    type: 'feature',
  },
  {
    day: 155,
    date: '2026-11-20',
    title: 'Settings in one place',
    description:
      'The 12h/24h and theme switches that sat in every page header are replaced by one settings button (a gear icon). It opens a small panel with Theme (Light, Auto, Dark), Clock (shown as “2:30 PM” or “14:30”), and Week starts (Sunday or Monday). The week-start choice was previously only on the Month page, where it still is. Esc or a tap outside closes the panel. The changelog page uses the same button. Choices are kept in the same places as before, so existing preferences carry over. No stored data changed.',
    type: 'design',
  },
  {
    day: 156,
    date: '2026-11-21',
    title: 'Recently deleted',
    description:
      'Deleted tasks are now kept for 30 days on a new Recently deleted page, reached from the “Your data” card or the command menu. Before, a deleted task could only be brought back during the few seconds the Undo toast was showing. Each entry shows where the task was (today, a later day, Someday, a routine, or finished) and when it was deleted. Restore puts it back exactly as it was, with its note, steps, schedule, and routine history; “Restore all” and “Empty” act on the whole list, and the trash icon removes one entry for good. It covers deletes from every page, bulk deletes, and a task overwritten by an older tab. One-off tasks finished more than a year ago, which the planner already removes on its own, are not kept. Deleted tasks are stored under a separate key; the planner’s stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 157,
    date: '2026-11-22',
    title: 'Repeat after it’s done',
    description:
      'A routine can now repeat a set number of days after it was last done, instead of on a fixed schedule. Type it in the add box (“Change sheets 2 weeks after done”, “Water plants 4 days after done”, “Haircut 6 weeks after finishing”, “Call home 10 days since last time”), or pick “After it’s done” in the repeat menu, where − and + step through 1 day to 1 year. The task appears on its due day and stays on today until it is checked off; the next one is counted from the day it was actually done, so doing it late moves the next one later. Its row shows how long ago it was last done, or when it comes back once it is done today. Past days it was not done on are not shown as missed. Its streak counts completions made within the gap of the one before. A rest day restarts the count like a completion. Stored data is now version 20, which adds the new repeat type; existing data loads unchanged.',
    type: 'feature',
  },
  {
    day: 158,
    date: '2026-11-23',
    title: 'Shift the rest of the day later',
    description:
      'When a timed task today is running late, the day’s “More” menu (and the command menu) offers “Shift … later”. It moves the earliest late task to start now, rounded up to the next 5 minutes, and moves every unfinished timed task after it by the same amount, so the gaps between them stay the same. Routines keep their usual time, a block you are inside right now is left where it is, and a task that would move past midnight stays put. Undo from the toast or with Ctrl+Z.',
    type: 'feature',
  },
  {
    day: 159,
    date: '2026-11-24',
    title: 'Keep track of what you’re waiting on',
    description:
      'A task that depends on someone else can be moved to a new “Waiting on” section on Today, from “Waiting on someone” in its schedule menu, or by starting a line with “Waiting on” or “Waiting for” in the add box (“Waiting on Sam for the contract” is saved as “Sam for the contract”). Waiting tasks stay out of today’s list and counts. Each row shows how long it has waited, in amber after a week, and the oldest are listed first. Check one off when it arrives and it joins today’s finished tasks, or tap “Do today” to bring it back. Search, Tags, Week and Recently deleted label these tasks “Waiting”. Stored data is now version 21, which adds an optional waiting date; existing data loads unchanged.',
    type: 'feature',
  },
  {
    day: 160,
    date: '2026-11-25',
    title: 'Tasks you do a few times',
    description:
      'Ending a task with “x8”, “8x” or “8 times” makes it a counted task (2 to 99). Its circle becomes a ring: each tap counts one and fills the ring, the count shows inside it and as “3/8” on the row, and the last tap checks it off. Adding “a day” (“Drink water 8 times a day”) also makes it repeat daily; a routine’s count starts over each day, while a one-off keeps its count until it’s done. Un-checking a finished counted task steps it back by one. Tap the “3/8” to take one back or stop counting. Checking a counted task off from the Week view, a reminder or a bulk selection finishes it in one step. Stored data is now version 22, which adds optional count fields; existing data loads unchanged.',
    type: 'feature',
  },
  {
    day: 161,
    date: '2026-11-26',
    title: 'Sort out carried-over tasks',
    description:
      'When two or more tasks are carried over from past days, a “Sort out” link appears next to “Bring all to today”, and the command menu has “Sort out carried-over tasks”. It shows each task on its own, with the day it was planned for and how long ago that was, and five choices: Today, Tomorrow, Someday, Already done or Delete. “Leave for now” skips one, and Back undoes the last choice. Keys: T, M, S, D and X choose, the right arrow skips, the left arrow goes back, Esc closes. At the end it lists what was moved, finished and deleted. Deleted tasks go to Recently deleted as usual. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 162,
    date: '2026-11-28',
    title: 'Keep your focus task on top',
    description:
      'In Focus mode, a “Pop out” button opens the focus card in a small window that stays on top of other apps. It shows the task, its check circle, its steps and the focus timer, and a running timer keeps going when it moves. Checking the task off there moves on to the next one. The page shows which task is floating and a “Bring it back” button; closing the small window or leaving Focus mode also brings it back. The button only appears in browsers that support it (Chrome and Edge on desktop). Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 163,
    date: '2026-11-29',
    title: 'See task names in the month',
    description:
      'On wide screens (1024px and up), the Month view is wider and each day cell lists what is planned instead of only colored dots: up to three lines, each with the same colored mark as the dot, the start time when there is one, and the task name, then any deadlines that day, then “+N more”. Finished tasks are struck through. Weekday headings use short names. Phones and narrower windows keep the dots. Tapping a day still opens its full list below. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 164,
    date: '2026-11-30',
    title: 'Add events from a calendar file',
    description:
      'The day menu, the command menu and the empty day now have “Add events from a calendar file”. You can also drop a file onto the page. It reads an .ics file, such as a meeting invite from an email or a calendar exported from Google, Apple or Outlook, and lists its events from today through the next 13 days, grouped by day, so you can choose which to add. Repeating events, exceptions, moved occurrences, time zones and all-day events are read; cancelled events are left out. Timed events start ticked. All-day events and events that already ended start unticked. Each chosen event becomes a task on its day, with its time, its length, and the location and description as its note. Events added from the file before show as “Added” and are skipped. Event rows carry an “Event” label. Today’s upcoming list shows events for tomorrow only, then a line with how many later events there are, linking to the Week view. An event left unchecked stays on its day and does not carry over. “Move to tomorrow” and “Shift later” leave events where they are. The file is read in the browser and not sent anywhere. Stored data is now version 23, which adds an optional calendar id to tasks; existing data loads unchanged.',
    type: 'feature',
  },
  {
    day: 165,
    date: '2026-12-01',
    title: 'Move tasks between days in the month',
    description:
      'The Month view can now reschedule tasks. In the day panel, each unfinished one-off task has a Move button: tap it, then tap a day in the grid to put the task there (Cancel or Esc stops). With a mouse you can also drag a task from the day panel, or a task line in a wide-screen day cell, onto another day. Days before today can’t be chosen. A line in the day panel names where the task went, with Show to open that day and Undo to put it back. Routines and finished tasks stay where they are. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 166,
    date: '2026-12-02',
    title: 'Fit untimed tasks into free time',
    description:
      'Today can now give its untimed tasks a start time in the free time around the timed ones. “Fit N untimed tasks into free time” is in the day’s More menu and the command menu, and shows as a button under the timeline once the day has a timed task. Tasks are placed in list order (starred first), each in the earliest gap from now that holds its estimate, on 5-minute marks, up to the wrap-up time or 10 PM when none is set. A task without an estimate gets 30 minutes. Timed tasks, routines and calendar events stay where they are. Tasks that don’t fit stay untimed and the message says how many. Undo puts everything back. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 167,
    date: '2026-12-03',
    title: 'Short timeline blocks show their name',
    description:
      'On the timeline, a block too narrow to hold its task’s name, which is common on a phone, now has the name written just after it, in the free time before the next block in its row. Long names are shortened with an ellipsis, and nothing is written when there is no room. The “+” for planning into that free time moves to the end of the gap, or is hidden when the name needs the space; the gap can still be tapped. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 168,
    date: '2026-12-04',
    title: 'Step ahead a week in the week view',
    description:
      'The week view has arrows above the days to show the next seven days, and the seven after that, up to twelve weeks ahead, with a “This week” button to return. Each day there works as it does in the first week: add a task under it, see what is due, or move a task to another day on the same page. The header shows the dates on screen. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 169,
    date: '2026-12-05',
    title: 'Reorder a task’s steps',
    description:
      'When a task has two or more steps, each step has a grip at its start. Drag the grip up or down, with a mouse or a finger, to move the step; the other steps slide aside to show where it will land. With the keyboard, focus the grip and press the up or down arrow. The new order is saved with the task. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 170,
    date: '2026-12-06',
    title: 'Routine steps reset each day',
    description:
      'Steps on a repeating task used to stay checked from one day to the next, so a checklist like a morning routine had to be unchecked by hand. Now a routine’s steps count only for the day they were checked: the next day they show unchecked, in the task list, in Focus mode and on the printed plan. Steps on one-off tasks stay checked as before. Steps already checked before this update stay checked until tomorrow. Stored data moves to version 24, which adds the date a routine’s steps were last changed.',
    type: 'fix',
  },
  {
    day: 171,
    date: '2026-12-07',
    title: 'Timeline names cut short less often',
    description:
      'On the timeline, a block that was wide enough for a few letters but not its whole task name showed a clipped name, with the length grip drawn over its last letters. Now each name is measured: if it doesn’t fit inside its block and the free time after the block shows all of it, or clearly more of it, the name is written there instead. A name written inside a block no longer runs under the grip. When a name after a block would be cut short, the “+” for that free time is hidden to make room; the free time can still be tapped. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 172,
    date: '2026-12-08',
    title: 'Take a short break after a focus block',
    description:
      'When a Focus mode timer block ends, the main button now offers a 5-minute break that starts right away; “Start again” is still beside it. During a break the ring shows the time left, it can be paused, and “Skip break” starts the next block at once. When the break ends, one tap starts the next block at the same length. Break time is not counted as focused time. If the tab is in the background and notifications are allowed, the end of a break sends a notification too. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 173,
    date: '2026-12-12',
    title: 'Today’s tasks have their own heading',
    description:
      'When tasks carried over from earlier days are listed above today’s, the carried-over tasks sat under a day heading (“Wednesday”) and today’s tasks followed with no heading, so they looked like part of that earlier day. Today’s tasks now have a “Today” heading in that case. Nothing changes when there are no carried-over tasks. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 174,
    date: '2026-12-13',
    title: 'Timeline names show before a block too',
    description:
      'On the timeline, a block too short to hold its name wrote the name in the free time after it, and showed no name when that space was too small, such as for a task near the end of the bar or one with another task right after it. The name is now written in the free time before the block, ending just before it, when that shows more of the name. Names written before a block stop short of the now-line. The “+” for that free time moves aside or is hidden to make room; the free time can still be tapped. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 175,
    date: '2026-12-14',
    title: 'The timeline shows how far into a block you are',
    description:
      'On the timeline, the now-line was drawn over everything, so when it passed through a block it ran across that block’s name. The line is now drawn behind the blocks. A block that is underway fills in the time already gone by, with a thin green edge at the current time, and its name is written on top. The dot above the line still marks now. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 176,
    date: '2026-12-15',
    title: 'The add box shows which day you mean',
    description:
      'When a task typed in the add box landed on a day later this week, the preview under the box named only the weekday (“Friday”, “due Fri”), so a phrase like “next Friday” didn’t say which Friday it meant. The preview now adds the date (“Friday, Dec 18”, “due Fri, Dec 18”). The note shown after editing a task’s title does the same. Today, Tomorrow, and dates further out read as before. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 177,
    date: '2026-12-16',
    title: 'Past days in the month show what you finished',
    description:
      'In the month view, a finished task was listed on the day it was planned, not the day it was done, so a task carried over and checked off today showed up on an earlier day and not on today. An unfinished task from an earlier day was listed both on that day and on today. A finished task is now listed on the day it was finished, and an unfinished one from an earlier day is listed only on today, as on the home page and in the week view. Calendar events stay on their own day. Dates before today are drawn in a lighter color, a past day’s panel shows how many tasks were finished, and its add box logs a task as done on that day instead of adding a new to-do. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 178,
    date: '2026-12-17',
    title: 'The now-line no longer runs through a name',
    description:
      'On the timeline, a name written in the free time after a short block was drawn under the now-line, so when that name reached past the current time the line ran through its letters. Names written beside a block are now drawn over the line, and where the line passes through one, the line breaks around the text. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 179,
    date: '2026-12-18',
    title: 'Tapping a day in the month shows it',
    description:
      'In the month view, the selected day’s tasks are listed below the calendar, which on a phone is usually off screen, so tapping a day changed nothing you could see. When that list is out of view, tapping a day now scrolls the page until it shows. When the list is already in view, the page stays put. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 180,
    date: '2026-12-19',
    title: 'The Add button moves aside as you scroll',
    description:
      'On a phone, the floating Add task button sat over the right edge of the task list, where each row keeps its menu and delete buttons, so it covered them on whichever row passed beneath it. The button now slides out of the way while you scroll down the page and comes back as soon as you scroll up. It still appears only while the add box is out of view, and tapping it works as before. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 181,
    date: '2026-12-20',
    title: 'A time block shows its length once',
    description:
      'A task with a time and a length showed the block on its time chip (“10 – 11 AM”) and the same length again on a separate chip beside it (“1h”). The separate chip is no longer shown on a task that has a time; it still shows on untimed tasks with an estimate. The time chip’s menu has a new “Ends at” field for setting where the block ends, and “Change estimate” stays in the task’s menu. An end time at or before the start time is ignored. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 182,
    date: '2026-12-21',
    title: 'Today’s bar in the week shows what’s done',
    description:
      'In the week view, each day has a bar whose length shows how many tasks it holds compared with the busiest day. Today’s bar was filled in solid green, so it looked finished even when nothing had been checked off. The bar keeps its length, and now only the share of that day’s tasks already done is green; the rest is gray, as on the other days. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 183,
    date: '2026-12-22',
    title: 'Holidays work as dates',
    description:
      'The add box now reads holidays that fall on the same date every year: Christmas Eve, Christmas, Boxing Day, New Year’s Eve, New Year’s Day, Valentine’s Day, St. Patrick’s Day, the Fourth of July and Halloween. “Call mom on Christmas” schedules the task for December 25, and “by Halloween” or “due Valentine’s Day” sets a deadline. The holiday needs “on”, “by” or “due” in front of it, so a title like “Buy Christmas gifts” stays as typed. A date already past this year goes to next year. Holidays whose date moves, such as Easter or Thanksgiving, are not read. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 184,
    date: '2026-12-23',
    title: 'Say “from 2 to 4” for a block',
    description:
      'A time block typed without AM or PM is now read after “from” (“Talk from 2:30 to 4”, “Work from 9 to 5”) or after “at” with a dash (“Lunch at 12-1”). The start hour is read the way “at 6” is: 1 to 6 is afternoon, 7 to 11 is morning, 12 is noon. The end is the next time that hour comes round after the start. A part of the day said with it moves the block, so “Dinner tonight from 7 to 9” is 7 to 9 PM. Separately, “at” before a block with AM or PM (“Meeting at 2:30-3pm”) was left at the end of the task name; it is now removed. “Read pages 9-11” and “at 10 to 11” stay as typed. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 185,
    date: '2026-12-24',
    title: 'Week, month and routines open on your plans',
    description:
      'The week, month and routines pages each began with a paragraph of instructions, which on a phone pushed the calendar or list down by several lines. The paragraphs are gone, so each page opens on its days or routines. A one-line hint now sits at the bottom of each page instead: what to type and how to move a task in the week, how to reschedule in the month, and what pausing does in routines. The routines page still shows how many are due, done and paused, now on a short line of its own at the top. Stored data is unchanged.',
    type: 'design',
  },
  {
    day: 186,
    date: '2026-12-25',
    title: 'Say “half past 3” or “in two weeks”',
    description:
      'The add box now reads times said the way people speak them: “half past 3” is 3:30, “quarter past 9” is 9:15, “quarter to 5” is 4:45, and “3 o’clock” is 3. Numbers written as words are read after “in”, “for” and “every” when a unit follows (“in two weeks”, “for thirty minutes”, “every three days”), and after “at” as an hour (“at five”). These follow the same AM/PM rules as the digits, so “at five” is 5 PM and “half past ten tonight” is 10:30 PM. If a spoken piece would be left in the task name, as in “Lunch at five guys”, the whole line is read as typed instead, and number words elsewhere (“Read two books”) are left alone. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 187,
    date: '2026-12-26',
    title: 'Tap “late” to move a task',
    description:
      'The amber “25m late” label on a timed task that has passed is now a button. Tapping it opens the snooze choices next to the task, with a new first choice, “Now”, which moves the task to the next five-minute mark (7:08 becomes 7:10). A time block keeps its length, so a 6–6:45 run moved at 7:08 becomes 7:10–7:55. “Now” appears only on a late task; the other choices are the same as in Snooze. Routines keep the plain label, since they cannot be snoozed. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 188,
    date: '2026-12-27',
    title: 'Repeat on “Mon Wed Fri”',
    description:
      'A list of weekday names at the end of a task, without “every” or “on” in front, now makes a routine on those days. “Gym Mon Wed Fri” used to become a one-off task named “Gym Mon Wed” on Friday; it is now “Gym”, repeating every Monday, Wednesday and Friday. Commas, slashes and “and” between the names work (“Swim Tue/Thu”, “Run Sat and Sun”), and a plural on its own counts too (“Yoga Tuesdays”). A single weekday name, as in “Call mom Friday”, is still read as that one day. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 189,
    date: '2026-12-28',
    title: '“Dinner at 7” means 7 PM',
    description:
      'A time typed without AM or PM now takes its half of the day from a meal named at the start or end of the task. “Dinner at 7” was set for 7 AM and is now 7 PM; “Breakfast at 6” was 6 PM and is now 6 AM. Dinner and supper read as evening, breakfast as morning, and the same goes for “Team dinner 7:30” and “Dinner with Sam from 7 to 9”. A meal word in the middle of a task (“Buy dinner groceries at 10”), an explicit AM or PM, and a part of the day said alongside (“tonight”, “morning”) are read as before. Lunch is unchanged, since its hours were already read right. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 190,
    date: '2026-12-29',
    title: 'A task for each time you type',
    description:
      'A line that names more than one time of day now adds one task for each. “Meds every day at 8am and 8pm” used to make a single routine named “Meds every day at 8am and” at 8 PM; it now makes two daily routines named “Meds”, one at 8 AM and one at 8 PM. Lists work too (“Stretch at 9, 1 and 5”), and anything else on the line, such as a day, a repeat or a #tag, goes on every task. Without “at” in front, each time needs AM, PM or a colon (“Pills 8am & 8pm”), so “Read chapters 2 and 3” is left as typed. The preview under the add box shows each time and how many tasks will be added. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 191,
    date: '2026-12-30',
    title: 'Say “1.5 hours” or “an hour and a half”',
    description:
      'Lengths and times from now can now include part of an hour. “for 1.5 hours”, “2.5h” and “.5 hr” set a length of 90, 150 and 30 minutes, and “in 1.5 hours” sets a time 90 minutes from now. Spoken halves work after “for” and “in”: “for an hour and a half”, “for 2 and a half hours”, “for two and a half hours”, and “in an hour and 20 minutes”. Before, a decimal left the whole line as typed, so “Meeting at 2:30 for 1.5 hours” got no time at all, and “Read for an hour and 15 minutes” became a 15-minute task named “Read for an hour and”; it is now a 75-minute task named “Read”. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 192,
    date: '2026-12-31',
    title: 'Say “before Friday” for a deadline',
    description:
      '“before” in front of a day now sets a deadline, one day earlier than the day named. “Book flights before Friday” used to add a task named “Book flights before” scheduled for Friday; it is now “Book flights”, kept on today and due Thursday. It works with the same days as “by”: weekdays, dates (“before Apr 15”), “the 15th”, “tomorrow”, and fixed holidays (“before Christmas” is due December 24). A deadline never lands before today, so “before tomorrow” is due today. Words after “before” that are not a day, as in “Stretch before work”, are left as typed. The list under “What you can type” has a new line for it. Stored data is unchanged.',
    type: 'fix',
  },
  {
    day: 193,
    date: '2027-01-01',
    title: 'Look back on a whole year',
    description:
      'The summary card at the top of History now has a row of tabs: “Last 30 days”, as before, and one for each calendar year with finished tasks on record. A year shows tasks done, active days, the busiest month and the longest run of days in a row, with a bar for each month and its count above it. The current year counts up to today. Finished one-off tasks are kept for a year, so the earliest months of a past year may show fewer than were done; routines keep every check-off. Stored data is unchanged.',
    type: 'feature',
  },
  {
    day: 194,
    date: '2027-01-02',
    title: 'Add a task to your calendar',
    description:
      'The menu that opens from a task’s time, or from Schedule, has a new “Add to calendar” item for any timed task. It downloads a calendar file (.ics) for that one task, with its length, note, tags and an alert at its start; on a phone, opening it offers to add it to the calendar app, whose alert fires even when this page is closed. A one-off task goes on its day, or today if it was carried over. A routine goes in as a repeating event on the same days it is due here, including weekdays, chosen days, every N days, “the first Monday” and month-end dates, and stops on its end date if it has one. Routines set to “3 times a week” or “3 days after done” have no fixed days, so the item is not offered for them. The existing “today’s timed tasks” calendar download now also writes routines as repeating events. Calendar files you import can now use BYSETPOS, as in a monthly “last weekday of the month” event. Stored data is unchanged.',
    type: 'feature',
  },
]

if (process.env.NODE_ENV !== 'production') {
  changelog.forEach((entry, i) => {
    if (entry.day !== i + 1) {
      throw new Error(
        `Changelog day numbers must be sequential: entry at index ${i} has day ${entry.day}, expected ${i + 1}`
      )
    }
  })
}

export function latestEntry(): ChangelogEntry {
  return changelog[changelog.length - 1]
}

export function currentDay(): number {
  return latestEntry().day
}

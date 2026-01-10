/**
 * Scheduler service - handles timed reminder emails
 *
 * SCHEDULING LOGIC:
 * -----------------
 * The scheduler runs on a polling interval (every minute by default).
 * On each tick, it:
 *   1. Loads all entries and their reminder statuses from storage
 *   2. For each entry, calculates elapsed time since creation
 *   3. Sends reminders if:
 *      - 3+ hours have passed AND 3h reminder not yet sent
 *      - 24+ hours have passed AND 24h reminder not yet sent
 *   4. Marks reminders as sent in storage to prevent duplicates
 *
 * WHY POLLING INSTEAD OF PRECISE TIMERS:
 * - Server restarts: setTimeout would lose scheduled jobs on restart.
 *   Polling rescans storage on each tick, so reminders are never lost.
 * - Simplicity: No need to manage timer IDs or complex job queues.
 * - Trade-off: Reminders may be delayed by up to POLL_INTERVAL_MS.
 *   For a personal reminder system, this is acceptable.
 */

import {
  getAllEntries,
  getAllReminderStatuses,
  markReminderSent,
  getReminderStatus,
} from './storage';
import { sendReminderEmail } from './email';
import { StudyEntry, ReminderStatus } from '../types';

/** How often to check for due reminders (1 minute) */
const POLL_INTERVAL_MS = 60 * 1000;

/** Reminder thresholds in milliseconds */
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

let schedulerInterval: NodeJS.Timeout | null = null;

/** Check if a reminder is due and send it if needed */
async function processEntry(
  entry: StudyEntry,
  status: ReminderStatus
): Promise<void> {
  const now = Date.now();
  const elapsed = now - entry.createdAt.getTime();

  // Check 3-hour reminder
  // Condition: 3+ hours elapsed AND not already sent
  if (elapsed >= THREE_HOURS_MS && !status.threeHourSent) {
    console.log(
      `[Scheduler] 3h reminder due for "${entry.topic}" (entry ${entry.id})`
    );
    const sent = await sendReminderEmail(entry, '3h');
    if (sent) {
      await markReminderSent(entry.id, '3h');
    }
  }

  // Check 24-hour reminder
  // Condition: 24+ hours elapsed AND not already sent
  if (elapsed >= TWENTY_FOUR_HOURS_MS && !status.twentyFourHourSent) {
    console.log(
      `[Scheduler] 24h reminder due for "${entry.topic}" (entry ${entry.id})`
    );
    const sent = await sendReminderEmail(entry, '24h');
    if (sent) {
      await markReminderSent(entry.id, '24h');
    }
  }
}

/** Main scheduler tick - check all entries for due reminders */
async function tick(): Promise<void> {
  const entries = await getAllEntries();
  const statuses = await getAllReminderStatuses();

  // Create a map for quick status lookup
  const statusMap = new Map<string, ReminderStatus>();
  for (const status of statuses) {
    statusMap.set(status.entryId, status);
  }

  // Process each entry
  for (const entry of entries) {
    const status = statusMap.get(entry.id);
    if (!status) {
      console.warn(`[Scheduler] No status found for entry ${entry.id}`);
      continue;
    }

    // Skip if all reminders already sent
    if (status.threeHourSent && status.twentyFourHourSent) {
      continue;
    }

    await processEntry(entry, status);
  }
}

/** Start the scheduler */
export function startScheduler(): void {
  if (schedulerInterval) {
    console.log('[Scheduler] Already running');
    return;
  }

  console.log('[Scheduler] Starting reminder scheduler');
  console.log(`[Scheduler] Polling every ${POLL_INTERVAL_MS / 1000} seconds`);

  // Run immediately on start to catch any due reminders
  tick().catch(err => console.error('[Scheduler] Tick error:', err));

  // Then run on interval
  schedulerInterval = setInterval(() => {
    tick().catch(err => console.error('[Scheduler] Tick error:', err));
  }, POLL_INTERVAL_MS);
}

/** Stop the scheduler */
export function stopScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('[Scheduler] Stopped');
  }
}

/** Get scheduler status (for debugging) */
export async function getSchedulerStatus(): Promise<{
  running: boolean;
  pendingReminders: Array<{
    entryId: string;
    topic: string;
    threeHourDue: boolean;
    twentyFourHourDue: boolean;
  }>;
}> {
  const entries = await getAllEntries();
  const now = Date.now();

  const pendingReminders = await Promise.all(
    entries.map(async entry => {
      const status = await getReminderStatus(entry.id);
      const elapsed = now - entry.createdAt.getTime();

      return {
        entryId: entry.id,
        topic: entry.topic,
        threeHourDue: elapsed >= THREE_HOURS_MS && !status?.threeHourSent,
        twentyFourHourDue:
          elapsed >= TWENTY_FOUR_HOURS_MS && !status?.twentyFourHourSent,
      };
    })
  );

  return {
    running: schedulerInterval !== null,
    pendingReminders: pendingReminders.filter(r => r.threeHourDue || r.twentyFourHourDue),
  };
}

/**
 * Storage service - handles JSON file persistence
 *
 * Uses a simple JSON file to store entries and reminder statuses.
 * Entries persist across server restarts.
 */

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  StudyEntry,
  CreateStudyEntryInput,
  ReminderStatus,
  StorageData,
} from '../types';

const DATA_FILE = path.join(__dirname, '../../data/entries.json');

/** Initialize empty storage structure */
function getEmptyStorage(): StorageData {
  return {
    entries: [],
    reminderStatuses: [],
  };
}

/** Read storage from disk, create if doesn't exist */
function readStorage(): StorageData {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const empty = getEmptyStorage();
      writeStorage(empty);
      return empty;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const data = JSON.parse(raw) as StorageData;

    // Convert date strings back to Date objects
    data.entries = data.entries.map(entry => ({
      ...entry,
      createdAt: new Date(entry.createdAt),
    }));

    return data;
  } catch {
    return getEmptyStorage();
  }
}

/** Write storage to disk */
function writeStorage(data: StorageData): void {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

/** Create a new study entry */
export function createEntry(input: CreateStudyEntryInput): StudyEntry {
  const storage = readStorage();

  const entry: StudyEntry = {
    id: uuidv4(),
    ...input,
    createdAt: new Date(),
  };

  // Create corresponding reminder status
  const reminderStatus: ReminderStatus = {
    entryId: entry.id,
    threeHourSent: false,
    twentyFourHourSent: false,
  };

  storage.entries.push(entry);
  storage.reminderStatuses.push(reminderStatus);
  writeStorage(storage);

  return entry;
}

/** Get all study entries */
export function getAllEntries(): StudyEntry[] {
  return readStorage().entries;
}

/** Get a single entry by ID */
export function getEntryById(id: string): StudyEntry | undefined {
  return readStorage().entries.find(e => e.id === id);
}

/** Get reminder status for an entry */
export function getReminderStatus(entryId: string): ReminderStatus | undefined {
  return readStorage().reminderStatuses.find(r => r.entryId === entryId);
}

/** Get all reminder statuses */
export function getAllReminderStatuses(): ReminderStatus[] {
  return readStorage().reminderStatuses;
}

/** Mark a reminder as sent */
export function markReminderSent(
  entryId: string,
  type: '3h' | '24h'
): void {
  const storage = readStorage();
  const status = storage.reminderStatuses.find(r => r.entryId === entryId);

  if (status) {
    if (type === '3h') {
      status.threeHourSent = true;
    } else {
      status.twentyFourHourSent = true;
    }
    writeStorage(storage);
  }
}

/** Delete an entry and its reminder status */
export function deleteEntry(id: string): boolean {
  const storage = readStorage();
  const initialLength = storage.entries.length;

  storage.entries = storage.entries.filter(e => e.id !== id);
  storage.reminderStatuses = storage.reminderStatuses.filter(
    r => r.entryId !== id
  );

  if (storage.entries.length < initialLength) {
    writeStorage(storage);
    return true;
  }
  return false;
}

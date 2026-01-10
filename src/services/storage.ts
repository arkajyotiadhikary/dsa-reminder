/**
 * Storage service - handles PostgreSQL persistence
 *
 * Uses PostgreSQL to store entries and reminder statuses.
 * Falls back to in-memory storage if DATABASE_URL is not set.
 */

import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import {
  StudyEntry,
  CreateStudyEntryInput,
  ReminderStatus,
} from '../types';

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    })
  : null;

/** Initialize database tables */
export async function initializeDatabase(): Promise<void> {
  if (!pool) {
    console.log('DATABASE_URL not set, using in-memory storage (data will not persist)');
    return;
  }

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS entries (
        id UUID PRIMARY KEY,
        topic VARCHAR(255) NOT NULL,
        problem_name VARCHAR(255) NOT NULL,
        concept_summary TEXT NOT NULL,
        approach_summary TEXT NOT NULL,
        common_pitfalls TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reminder_statuses (
        entry_id UUID PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
        three_hour_sent BOOLEAN DEFAULT FALSE,
        twenty_four_hour_sent BOOLEAN DEFAULT FALSE
      )
    `);

    console.log('Database tables initialized');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

// In-memory fallback storage
let memoryEntries: StudyEntry[] = [];
let memoryStatuses: ReminderStatus[] = [];

/** Create a new study entry */
export async function createEntry(input: CreateStudyEntryInput): Promise<StudyEntry> {
  const id = uuidv4();
  const createdAt = new Date();

  const entry: StudyEntry = {
    id,
    ...input,
    createdAt,
  };

  if (!pool) {
    memoryEntries.push(entry);
    memoryStatuses.push({
      entryId: id,
      threeHourSent: false,
      twentyFourHourSent: false,
    });
    return entry;
  }

  await pool.query(
    `INSERT INTO entries (id, topic, problem_name, concept_summary, approach_summary, common_pitfalls, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, input.topic, input.problemName, input.conceptSummary, input.approachSummary, input.commonPitfalls, createdAt]
  );

  await pool.query(
    `INSERT INTO reminder_statuses (entry_id) VALUES ($1)`,
    [id]
  );

  return entry;
}

/** Get all study entries */
export async function getAllEntries(): Promise<StudyEntry[]> {
  if (!pool) {
    return memoryEntries;
  }

  const result = await pool.query(
    `SELECT id, topic, problem_name, concept_summary, approach_summary, common_pitfalls, created_at
     FROM entries ORDER BY created_at DESC`
  );

  return result.rows.map(row => ({
    id: row.id,
    topic: row.topic,
    problemName: row.problem_name,
    conceptSummary: row.concept_summary,
    approachSummary: row.approach_summary,
    commonPitfalls: row.common_pitfalls,
    createdAt: new Date(row.created_at),
  }));
}

/** Get a single entry by ID */
export async function getEntryById(id: string): Promise<StudyEntry | undefined> {
  if (!pool) {
    return memoryEntries.find(e => e.id === id);
  }

  const result = await pool.query(
    `SELECT id, topic, problem_name, concept_summary, approach_summary, common_pitfalls, created_at
     FROM entries WHERE id = $1`,
    [id]
  );

  if (result.rows.length === 0) return undefined;

  const row = result.rows[0];
  return {
    id: row.id,
    topic: row.topic,
    problemName: row.problem_name,
    conceptSummary: row.concept_summary,
    approachSummary: row.approach_summary,
    commonPitfalls: row.common_pitfalls,
    createdAt: new Date(row.created_at),
  };
}

/** Get reminder status for an entry */
export async function getReminderStatus(entryId: string): Promise<ReminderStatus | undefined> {
  if (!pool) {
    return memoryStatuses.find(r => r.entryId === entryId);
  }

  const result = await pool.query(
    `SELECT entry_id, three_hour_sent, twenty_four_hour_sent
     FROM reminder_statuses WHERE entry_id = $1`,
    [entryId]
  );

  if (result.rows.length === 0) return undefined;

  const row = result.rows[0];
  return {
    entryId: row.entry_id,
    threeHourSent: row.three_hour_sent,
    twentyFourHourSent: row.twenty_four_hour_sent,
  };
}

/** Get all reminder statuses */
export async function getAllReminderStatuses(): Promise<ReminderStatus[]> {
  if (!pool) {
    return memoryStatuses;
  }

  const result = await pool.query(
    `SELECT entry_id, three_hour_sent, twenty_four_hour_sent FROM reminder_statuses`
  );

  return result.rows.map(row => ({
    entryId: row.entry_id,
    threeHourSent: row.three_hour_sent,
    twentyFourHourSent: row.twenty_four_hour_sent,
  }));
}

/** Mark a reminder as sent */
export async function markReminderSent(
  entryId: string,
  type: '3h' | '24h'
): Promise<void> {
  if (!pool) {
    const status = memoryStatuses.find(r => r.entryId === entryId);
    if (status) {
      if (type === '3h') {
        status.threeHourSent = true;
      } else {
        status.twentyFourHourSent = true;
      }
    }
    return;
  }

  const column = type === '3h' ? 'three_hour_sent' : 'twenty_four_hour_sent';
  await pool.query(
    `UPDATE reminder_statuses SET ${column} = TRUE WHERE entry_id = $1`,
    [entryId]
  );
}

/** Delete an entry and its reminder status */
export async function deleteEntry(id: string): Promise<boolean> {
  if (!pool) {
    const initialLength = memoryEntries.length;
    memoryEntries = memoryEntries.filter(e => e.id !== id);
    memoryStatuses = memoryStatuses.filter(r => r.entryId !== id);
    return memoryEntries.length < initialLength;
  }

  const result = await pool.query(
    `DELETE FROM entries WHERE id = $1`,
    [id]
  );

  return (result.rowCount ?? 0) > 0;
}

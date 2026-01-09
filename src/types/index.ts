/**
 * Core type definitions for the DSA reminder system
 */

/** A single DSA study entry */
export interface StudyEntry {
  id: string;
  topic: string;
  problemName: string;
  conceptSummary: string;
  approachSummary: string;
  commonPitfalls: string;
  createdAt: Date;
}

/** Input for creating a new study entry (without id and createdAt) */
export interface CreateStudyEntryInput {
  topic: string;
  problemName: string;
  conceptSummary: string;
  approachSummary: string;
  commonPitfalls: string;
}

/** Tracks which reminders have been sent for each entry */
export interface ReminderStatus {
  entryId: string;
  threeHourSent: boolean;
  twentyFourHourSent: boolean;
}

/** Combined storage format for the JSON file */
export interface StorageData {
  entries: StudyEntry[];
  reminderStatuses: ReminderStatus[];
}

/** Email configuration */
export interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  recipientEmail: string;
}

/** Reminder type for scheduling */
export type ReminderType = '3h' | '24h';

import { Router, Request, Response } from 'express';
import {
  createEntry,
  getAllEntries,
  getEntryById,
  deleteEntry,
  getReminderStatus,
} from '../services/storage';
import { CreateStudyEntryInput } from '../types';

const router = Router();

function validateInput(body: unknown): {
  valid: boolean;
  error?: string;
  data?: CreateStudyEntryInput;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object' };
  }

  const obj = body as Record<string, unknown>;
  const required = [
    'topic',
    'problemName',
    'conceptSummary',
    'approachSummary',
    'commonPitfalls',
  ];

  for (const field of required) {
    if (typeof obj[field] !== 'string' || obj[field] === '') {
      return { valid: false, error: `Missing or invalid field: ${field}` };
    }
  }

  return {
    valid: true,
    data: {
      topic: obj.topic as string,
      problemName: obj.problemName as string,
      conceptSummary: obj.conceptSummary as string,
      approachSummary: obj.approachSummary as string,
      commonPitfalls: obj.commonPitfalls as string,
    },
  };
}

router.post('/', async (req: Request, res: Response) => {
  const validation = validateInput(req.body);

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const entry = await createEntry(validation.data!);

  console.log(`[API] Created entry: ${entry.id} (${entry.topic})`);

  res.status(201).json({
    message: 'Entry created successfully',
    entry,
    reminders: {
      threeHour: new Date(entry.createdAt.getTime() + 3 * 60 * 60 * 1000),
      twentyFourHour: new Date(entry.createdAt.getTime() + 24 * 60 * 60 * 1000),
    },
  });
});

router.get('/', async (_req: Request, res: Response) => {
  const entries = await getAllEntries();

  const entriesWithStatus = await Promise.all(
    entries.map(async entry => ({
      ...entry,
      reminderStatus: await getReminderStatus(entry.id),
    }))
  );

  res.json({
    count: entries.length,
    entries: entriesWithStatus,
  });
});

router.get('/:id', async (req: Request, res: Response) => {
  const entry = await getEntryById(req.params.id);

  if (!entry) {
    res.status(404).json({ error: 'Entry not found' });
    return;
  }

  res.json({
    entry,
    reminderStatus: await getReminderStatus(entry.id),
  });
});

router.delete('/:id', async (req: Request, res: Response) => {
  const deleted = await deleteEntry(req.params.id);

  if (!deleted) {
    res.status(404).json({ error: 'Entry not found' });
    return;
  }

  console.log(`[API] Deleted entry: ${req.params.id}`);
  res.json({ message: 'Entry deleted successfully' });
});

export default router;

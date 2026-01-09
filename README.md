# DSA Study Reminder System

Personal email notification system for reinforcing DSA concepts through spaced recall.

## Project Structure

```
dsa-reminder/
├── src/
│   ├── types/
│   │   └── index.ts        # TypeScript type definitions
│   ├── services/
│   │   ├── storage.ts      # JSON file persistence
│   │   ├── scheduler.ts    # Reminder scheduling logic
│   │   └── email.ts        # Nodemailer email service
│   ├── routes/
│   │   └── entries.ts      # REST API endpoints
│   └── index.ts            # Main entry point
├── data/
│   └── entries.json        # Persisted study entries (auto-created)
├── package.json
├── tsconfig.json
└── .env.example
```

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure email (copy and edit):
```bash
cp .env.example .env
```

Edit `.env` with your SMTP credentials:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
RECIPIENT_EMAIL=your-email@gmail.com
```

For Gmail, generate an "App Password" at https://myaccount.google.com/apppasswords

3. Run the server:
```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## API Usage

### Create a Study Entry

```bash
curl -X POST http://localhost:3000/entries \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Binary Search",
    "problemName": "Search in Rotated Sorted Array",
    "conceptSummary": "Binary search works on sorted arrays by repeatedly dividing the search space in half. For rotated arrays, determine which half is sorted and adjust bounds accordingly.",
    "approachSummary": "1. Find mid point. 2. Check if left half is sorted (nums[left] <= nums[mid]). 3. If target is in sorted half, search there; else search other half. 4. Time: O(log n), Space: O(1).",
    "commonPitfalls": "Off-by-one errors with boundary conditions. Forgetting to handle duplicates. Not checking if target equals mid before continuing search."
  }'
```

Response:
```json
{
  "message": "Entry created successfully",
  "entry": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "topic": "Binary Search",
    "problemName": "Search in Rotated Sorted Array",
    "conceptSummary": "Binary search works on sorted arrays...",
    "approachSummary": "1. Find mid point...",
    "commonPitfalls": "Off-by-one errors...",
    "createdAt": "2024-01-15T10:30:00.000Z"
  },
  "reminders": {
    "threeHour": "2024-01-15T13:30:00.000Z",
    "twentyFourHour": "2024-01-16T10:30:00.000Z"
  }
}
```

### List All Entries

```bash
curl http://localhost:3000/entries
```

### Get Specific Entry

```bash
curl http://localhost:3000/entries/{id}
```

### Delete Entry

```bash
curl -X DELETE http://localhost:3000/entries/{id}
```

### Health Check

```bash
curl http://localhost:3000/health
```

### Debug Scheduler

```bash
curl http://localhost:3000/debug/scheduler
```

## Sample Email Output

```
=================================================
DSA Study Reminder (3-hour)
=================================================

Topic: Binary Search
Problem: Search in Rotated Sorted Array

-------------------------------------------------
CONCEPT SUMMARY
-------------------------------------------------
Binary search works on sorted arrays by repeatedly dividing the search
space in half. For rotated arrays, determine which half is sorted and
adjust bounds accordingly.

-------------------------------------------------
APPROACH SUMMARY
-------------------------------------------------
1. Find mid point.
2. Check if left half is sorted (nums[left] <= nums[mid]).
3. If target is in sorted half, search there; else search other half.
4. Time: O(log n), Space: O(1).

-------------------------------------------------
COMMON PITFALLS
-------------------------------------------------
Off-by-one errors with boundary conditions. Forgetting to handle
duplicates. Not checking if target equals mid before continuing search.

-------------------------------------------------
RECALL QUESTION
-------------------------------------------------
What approach would you use to solve "Search in Rotated Sorted Array"?

Take a moment to answer this question before checking your notes!

-------------------------------------------------
Originally studied: 1/15/2024, 10:30:00 AM
```

## Scheduling Logic

The scheduler uses a polling approach (checks every 60 seconds):

1. **Why polling instead of setTimeout?**
   - Survives server restarts - timers would be lost on restart
   - Simple to implement and reason about
   - Trade-off: Up to 60 second delay on reminders (acceptable for personal use)

2. **When reminders are sent:**
   - **3-hour reminder**: Sent once elapsed time >= 3 hours AND not already sent
   - **24-hour reminder**: Sent once elapsed time >= 24 hours AND not already sent

3. **Persistence:**
   - Entries and reminder statuses stored in `data/entries.json`
   - Survives restarts - won't send duplicate reminders

## Type Definitions

```typescript
interface StudyEntry {
  id: string;
  topic: string;
  problemName: string;
  conceptSummary: string;
  approachSummary: string;
  commonPitfalls: string;
  createdAt: Date;
}

interface ReminderStatus {
  entryId: string;
  threeHourSent: boolean;
  twentyFourHourSent: boolean;
}

type ReminderType = '3h' | '24h';
```

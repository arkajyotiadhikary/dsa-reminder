import nodemailer from 'nodemailer';
import { StudyEntry, ReminderType } from '../types';


let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

function generateRecallQuestion(entry: StudyEntry): string {
  const questions = [
    `Can you explain the core concept behind "${entry.topic}" without looking at notes?`,
    `What approach would you use to solve "${entry.problemName}"?`,
    `What are the common pitfalls when working with "${entry.topic}"?`,
    `How would you explain "${entry.topic}" to someone new to DSA?`,
  ];

  const index =
    entry.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) %
    questions.length;
  return questions[index];
}

/** Format the email body   */
function formatEmailBody(entry: StudyEntry, reminderType: ReminderType): string {
  const timeLabel = reminderType === '3h' ? '3-hour' : '24-hour';
  const recallQuestion = generateRecallQuestion(entry);

  return `
=================================================
DSA Study Reminder (${timeLabel})
=================================================

Topic: ${entry.topic}
Problem: ${entry.problemName}

-------------------------------------------------
CONCEPT SUMMARY
-------------------------------------------------
${entry.conceptSummary}

-------------------------------------------------
APPROACH SUMMARY
-------------------------------------------------
${entry.approachSummary}

-------------------------------------------------
COMMON PITFALLS
-------------------------------------------------
${entry.commonPitfalls}

-------------------------------------------------
RECALL QUESTION
-------------------------------------------------
${recallQuestion}

Take a moment to answer this question before checking your notes!

-------------------------------------------------
Originally studied: ${entry.createdAt.toLocaleString()}
  `.trim();
}

/** Send a reminder email for a study entry */
export async function sendReminderEmail(
  entry: StudyEntry,
  reminderType: ReminderType
): Promise<boolean> {
  const recipientEmail = process.env.RECIPIENT_EMAIL;

  if (!recipientEmail) {
    console.error('[Email] RECIPIENT_EMAIL not configured');
    return false;
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error('[Email] SMTP credentials not configured');
    return false;
  }

  const timeLabel = reminderType === '3h' ? '3-Hour' : '24-Hour';
  const subject = `[DSA Reminder] ${timeLabel}: ${entry.topic} - ${entry.problemName}`;
  const body = formatEmailBody(entry, reminderType);

  try {
    const transport = getTransporter();

    await transport.sendMail({
      from: process.env.SMTP_USER,
      to: recipientEmail,
      subject,
      text: body,
    });

    console.log(
      `[Email] Sent ${reminderType} reminder for entry ${entry.id} (${entry.topic})`
    );
    return true;
  } catch (error) {
    console.error(`[Email] Failed to send reminder:`, error);
    return false;
  }
}

/** Verify SMTP connection (useful for startup check) */
export async function verifyEmailConnection(): Promise<boolean> {
  try {
    const transport = getTransporter();
    await transport.verify();
    console.log('[Email] SMTP connection verified');
    return true;
  } catch (error) {
    console.error('[Email] SMTP verification failed:', error);
    return false;
  }
}

/** Send a test email to verify configuration */
export async function sendTestEmail(): Promise<{ success: boolean; error?: string }> {
  const recipientEmail = process.env.RECIPIENT_EMAIL;

  if (!recipientEmail) {
    return { success: false, error: 'RECIPIENT_EMAIL not configured' };
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return { success: false, error: 'SMTP credentials not configured' };
  }

  try {
    const transport = getTransporter();

    await transport.sendMail({
      from: process.env.SMTP_USER,
      to: recipientEmail,
      subject: '[DSA Reminder] Test Email',
      text: `
=================================================
DSA Study Reminder - Test Email
=================================================

This is a test email from your DSA Reminder system.

If you received this, your email configuration is working correctly.

Configuration:
- SMTP Host: ${process.env.SMTP_HOST}
- SMTP Port: ${process.env.SMTP_PORT}
- From: ${process.env.SMTP_USER}
- To: ${recipientEmail}

Sent at: ${new Date().toLocaleString()}
=================================================
      `.trim(),
    });

    console.log('[Email] Test email sent successfully');
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Email] Test email failed:', message);
    return { success: false, error: message };
  }
}

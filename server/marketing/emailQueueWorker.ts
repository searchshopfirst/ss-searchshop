import { db } from "../db";
import { sql } from "drizzle-orm";
import { sendEmail } from './sesClient';

const TENANT_ID = '00000000-0000-0000-0000-000000000000';
const BATCH_SIZE = 10;
const DELAY_BETWEEN_BATCHES = 2000;
const WORKER_INTERVAL = 5000;

let workerRunning = false;
let workerInterval: NodeJS.Timeout | null = null;

interface PendingRecipient {
  id: string;
  campaign_id: string;
  contact_id: string;
  contact_email: string;
  contact_first_name: string | null;
  contact_last_name: string | null;
  campaign_subject: string;
  campaign_html: string | null;
  campaign_text: string | null;
  campaign_from_email: string;
  campaign_from_name: string | null;
  tracking_token: string;
}

async function skipSuppressedEmails(): Promise<number> {
  try {
    const result = await db.execute(sql`
      UPDATE marketing.campaign_recipients cr
      SET status = 'failed',
          error_message = 'Email address is on suppression list',
          updated_at = NOW()
      FROM marketing.contacts c
      JOIN marketing.suppressions s ON c.email = s.email
      WHERE cr.contact_id = c.id
        AND cr.status = 'pending'
        AND cr.tenant_id = ${TENANT_ID}
      RETURNING cr.id
    `);
    const rows = result.rows || [];
    if (rows.length > 0) {
      console.log(`[EMAIL WORKER] Skipped ${rows.length} emails to suppressed addresses`);
    }
    return rows.length;
  } catch (error) {
    console.error('[EMAIL WORKER] Error skipping suppressed emails:', error);
    return 0;
  }
}

async function processBatch(): Promise<number> {
  try {
    await skipSuppressedEmails();
    
    const result = await db.execute(sql`
      SELECT 
        cr.id,
        cr.campaign_id,
        cr.contact_id,
        cr.tracking_token,
        c.email as contact_email,
        c.first_name as contact_first_name,
        c.last_name as contact_last_name,
        cam.subject as campaign_subject,
        cam.html_content as campaign_html,
        cam.text_content as campaign_text,
        cam.from_email as campaign_from_email,
        cam.from_name as campaign_from_name
      FROM marketing.campaign_recipients cr
      JOIN marketing.contacts c ON cr.contact_id = c.id
      JOIN marketing.campaigns cam ON cr.campaign_id = cam.id
      LEFT JOIN marketing.suppressions s ON c.email = s.email
      WHERE cr.status = 'pending' 
        AND cr.tenant_id = ${TENANT_ID}
        AND s.email IS NULL
      ORDER BY cr.created_at ASC
      LIMIT ${BATCH_SIZE}
    `);

    const recipients = (result.rows || []) as PendingRecipient[];
    if (recipients.length === 0) return 0;

    console.log(`[EMAIL WORKER] Processing ${recipients.length} pending emails...`);

    for (const recipient of recipients) {
      try {
        let personalizedHtml = recipient.campaign_html 
          ? personalizeContent(recipient.campaign_html, recipient)
          : null;
        
        const personalizedText = recipient.campaign_text
          ? personalizeContent(recipient.campaign_text, recipient)
          : null;

        if (personalizedHtml) {
          personalizedHtml = trackLinks(personalizedHtml, recipient.tracking_token);
          personalizedHtml = injectTrackingPixel(personalizedHtml, recipient.tracking_token);
        }

        const messageId = await sendEmail({
          to: recipient.contact_email,
          subject: recipient.campaign_subject,
          html: personalizedHtml || undefined,
          text: personalizedText || undefined,
          fromEmail: recipient.campaign_from_email,
          fromName: recipient.campaign_from_name || undefined,
        });

        await db.execute(sql`
          UPDATE marketing.campaign_recipients 
          SET status = 'sent',
              sent_at = NOW(),
              ses_message_id = ${messageId},
              updated_at = NOW()
          WHERE id = ${recipient.id}::uuid
        `);

        console.log(`[EMAIL WORKER] Sent email to ${recipient.contact_email} (MessageID: ${messageId})`);

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        await db.execute(sql`
          UPDATE marketing.campaign_recipients 
          SET status = 'failed',
              error_message = ${errorMessage},
              updated_at = NOW()
          WHERE id = ${recipient.id}::uuid
        `);

        console.error(`[EMAIL WORKER] Failed to send email to ${recipient.contact_email}:`, errorMessage);
      }
    }

    return recipients.length;

  } catch (error) {
    console.error('[EMAIL WORKER] Error processing email batch:', error);
    return 0;
  }
}

function personalizeContent(content: string, recipient: PendingRecipient): string {
  return content
    .replace(/\{\{first_name\}\}/gi, recipient.contact_first_name || '')
    .replace(/\{\{last_name\}\}/gi, recipient.contact_last_name || '')
    .replace(/\{\{email\}\}/gi, recipient.contact_email);
}

function injectTrackingPixel(html: string, trackingToken: string): string {
  const baseUrl = process.env.REPLIT_DEV_DOMAIN 
    ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
    : 'http://localhost:5000';
  
  const trackingPixel = `<img src="${baseUrl}/track/open/${trackingToken}" width="1" height="1" style="display:none;" alt="" />`;
  
  if (html.includes('</body>')) {
    return html.replace('</body>', `${trackingPixel}</body>`);
  } else {
    return html + trackingPixel;
  }
}

function trackLinks(html: string, trackingToken: string): string {
  const baseUrl = process.env.REPLIT_DEV_DOMAIN 
    ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
    : 'http://localhost:5000';
  
  return html.replace(/href="([^"]+)"/gi, (match, url) => {
    if (url.startsWith('mailto:') || url.startsWith('tel:') || url.startsWith('#')) {
      return match;
    }
    if (url.includes('/track/click/')) {
      return match;
    }
    const encodedUrl = encodeURIComponent(url);
    const trackingUrl = `${baseUrl}/track/click/${trackingToken}?url=${encodedUrl}`;
    return `href="${trackingUrl}"`;
  });
}

async function workerLoop() {
  if (!workerRunning) return;

  try {
    const processed = await processBatch();
    
    if (processed > 0) {
      await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
      setImmediate(() => workerLoop());
    }
  } catch (error) {
    console.error('[EMAIL WORKER] Error in worker loop:', error);
  }
}

export function startEmailWorker() {
  if (workerRunning) {
    console.log('[EMAIL WORKER] Email worker is already running');
    return;
  }

  console.log('[EMAIL WORKER] Starting email queue worker...');
  workerRunning = true;
  workerLoop();

  workerInterval = setInterval(() => {
    workerLoop();
  }, WORKER_INTERVAL);

  console.log('[EMAIL WORKER] Email queue worker started');
}

export function stopEmailWorker() {
  if (!workerRunning) {
    console.log('[EMAIL WORKER] Email worker is not running');
    return;
  }

  console.log('[EMAIL WORKER] Stopping email queue worker...');
  workerRunning = false;

  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }

  console.log('[EMAIL WORKER] Email queue worker stopped');
}

export function getWorkerStatus() {
  return {
    running: workerRunning,
    batchSize: BATCH_SIZE,
    delayBetweenBatches: DELAY_BETWEEN_BATCHES,
    workerInterval: WORKER_INTERVAL,
  };
}

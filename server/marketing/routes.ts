import { Router, Request, Response } from 'express';
import multer from 'multer';
import Papa from 'papaparse';
import { db } from "../db";
import { sql } from "drizzle-orm";
import { buildWhereFromSegment } from './segmentBuilder';
import { sendEmail, SES_SENDER } from './sesClient';
import { getWorkerStatus, startEmailWorker, stopEmailWorker } from './emailQueueWorker';

const router = Router();
const TENANT_ID = '00000000-0000-0000-0000-000000000000';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

// ========== CONTACTS ==========

router.get('/contacts', async (req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.contacts 
      WHERE tenant_id = ${TENANT_ID} 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching contacts:', error);
    res.status(500).json({ error: 'Failed to fetch contacts' });
  }
});

router.get('/contacts/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.execute(sql`
      SELECT * FROM marketing.contacts 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching contact:', error);
    res.status(500).json({ error: 'Failed to fetch contact' });
  }
});

router.post('/contacts', async (req: Request, res: Response) => {
  try {
    const { email, first_name, last_name, phone, company, status } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.contacts (tenant_id, email, first_name, last_name, phone, company, status)
      VALUES (${TENANT_ID}, ${email}, ${first_name || null}, ${last_name || null}, ${phone || null}, ${company || null}, ${status || 'active'})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error('Error creating contact:', error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Contact with this email already exists' });
    }
    res.status(500).json({ error: 'Failed to create contact' });
  }
});

router.put('/contacts/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { email, first_name, last_name, phone, company, status } = req.body;
    
    const result = await db.execute(sql`
      UPDATE marketing.contacts 
      SET email = COALESCE(${email}, email),
          first_name = COALESCE(${first_name}, first_name),
          last_name = COALESCE(${last_name}, last_name),
          phone = COALESCE(${phone}, phone),
          company = COALESCE(${company}, company),
          status = COALESCE(${status}, status),
          updated_at = NOW()
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
      RETURNING *
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Error updating contact:', error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Contact with this email already exists' });
    }
    res.status(500).json({ error: 'Failed to update contact' });
  }
});

router.delete('/contacts/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await db.execute(sql`
      DELETE FROM marketing.contacts 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID} 
      RETURNING id
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Contact not found' });
    }
    
    res.json({ message: 'Contact deleted successfully', id: (result.rows[0] as any).id });
  } catch (error) {
    console.error('Error deleting contact:', error);
    res.status(500).json({ error: 'Failed to delete contact' });
  }
});

router.post('/contacts/import', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const csvContent = req.file.buffer.toString('utf-8');
    
    const parsed = Papa.parse(csvContent, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim().toLowerCase().replace(/\s+/g, '_'),
    });

    if (parsed.errors.length > 0) {
      return res.status(400).json({ error: 'Invalid CSV format', details: parsed.errors });
    }

    const rows = parsed.data as any[];
    
    if (rows.length === 0) {
      return res.status(400).json({ error: 'CSV file is empty' });
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ row: number; email: string; error: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 2;

      try {
        const email = row.email?.trim();
        if (!email) {
          errors.push({ row: rowNumber, email: '', error: 'Missing email address' });
          skipped++;
          continue;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.push({ row: rowNumber, email, error: 'Invalid email format' });
          skipped++;
          continue;
        }

        const result = await db.execute(sql`
          INSERT INTO marketing.contacts (
            email, first_name, last_name, phone, company, status, tenant_id
          )
          VALUES (${email.toLowerCase()}, ${row.first_name?.trim() || null}, ${row.last_name?.trim() || null}, ${row.phone?.trim() || null}, ${row.company?.trim() || null}, 'active', ${TENANT_ID})
          ON CONFLICT (email, tenant_id) 
          DO UPDATE SET
            first_name = COALESCE(EXCLUDED.first_name, marketing.contacts.first_name),
            last_name = COALESCE(EXCLUDED.last_name, marketing.contacts.last_name),
            phone = COALESCE(EXCLUDED.phone, marketing.contacts.phone),
            company = COALESCE(EXCLUDED.company, marketing.contacts.company),
            updated_at = NOW()
          RETURNING (xmax = 0) AS is_new
        `);

        const isNew = (result.rows[0] as any)?.is_new;
        if (isNew) {
          created++;
        } else {
          updated++;
        }

      } catch (error: any) {
        errors.push({ row: rowNumber, email: row.email || '', error: error.message || 'Unknown error' });
        skipped++;
      }
    }

    res.json({
      success: true,
      total: rows.length,
      created,
      updated,
      skipped,
      errors: errors.slice(0, 100),
    });

  } catch (error: any) {
    console.error('Error importing contacts:', error);
    res.status(500).json({ error: error.message || 'Failed to import contacts' });
  }
});

// ========== LISTS ==========

router.get('/lists', async (req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.lists 
      WHERE tenant_id = ${TENANT_ID} 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching lists:', error);
    res.status(500).json({ error: 'Failed to fetch lists' });
  }
});

router.get('/lists/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.execute(sql`
      SELECT * FROM marketing.lists 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'List not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching list:', error);
    res.status(500).json({ error: 'Failed to fetch list' });
  }
});

router.post('/lists', async (req: Request, res: Response) => {
  try {
    const { name, description, metadata } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'List name is required' });
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.lists (tenant_id, name, description, metadata)
      VALUES (${TENANT_ID}, ${name}, ${description || null}, ${JSON.stringify(metadata || {})})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating list:', error);
    res.status(500).json({ error: 'Failed to create list' });
  }
});

router.put('/lists/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, metadata } = req.body;
    
    const result = await db.execute(sql`
      UPDATE marketing.lists 
      SET name = COALESCE(${name}, name),
          description = COALESCE(${description}, description),
          metadata = COALESCE(${metadata ? JSON.stringify(metadata) : null}, metadata),
          updated_at = NOW()
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
      RETURNING *
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'List not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating list:', error);
    res.status(500).json({ error: 'Failed to update list' });
  }
});

router.delete('/lists/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await db.execute(sql`
      DELETE FROM marketing.lists 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID} 
      RETURNING id
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'List not found' });
    }
    
    res.json({ message: 'List deleted successfully' });
  } catch (error) {
    console.error('Error deleting list:', error);
    res.status(500).json({ error: 'Failed to delete list' });
  }
});

router.get('/lists/:id/subscribers', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await db.execute(sql`
      SELECT c.*, ls.status as subscription_status, ls.subscribed_at, ls.unsubscribed_at
      FROM marketing.list_subscriptions ls
      JOIN marketing.contacts c ON c.id = ls.contact_id
      WHERE ls.list_id = ${id}::uuid AND ls.tenant_id = ${TENANT_ID}
      ORDER BY ls.subscribed_at DESC
    `);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching list subscribers:', error);
    res.status(500).json({ error: 'Failed to fetch list subscribers' });
  }
});

router.post('/lists/:id/subscribe', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { contact_ids } = req.body;
    
    if (!Array.isArray(contact_ids) || contact_ids.length === 0) {
      return res.status(400).json({ error: 'contact_ids array is required' });
    }
    
    const subscriptions = [];
    for (const contact_id of contact_ids) {
      try {
        const result = await db.execute(sql`
          INSERT INTO marketing.list_subscriptions (tenant_id, list_id, contact_id, status, subscribed_at)
          VALUES (${TENANT_ID}, ${id}::uuid, ${contact_id}::uuid, 'subscribed', NOW())
          ON CONFLICT (list_id, contact_id) 
          DO UPDATE SET status = 'subscribed', subscribed_at = NOW(), unsubscribed_at = NULL, updated_at = NOW()
          RETURNING *
        `);
        subscriptions.push(result.rows[0]);
      } catch (error) {
        console.error(`Error subscribing contact ${contact_id}:`, error);
      }
    }
    
    res.status(201).json({ message: `Successfully subscribed ${subscriptions.length} contact(s)`, subscriptions });
  } catch (error) {
    console.error('Error subscribing contacts:', error);
    res.status(500).json({ error: 'Failed to subscribe contacts' });
  }
});

router.post('/lists/:id/unsubscribe', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { contact_ids } = req.body;
    
    if (!Array.isArray(contact_ids) || contact_ids.length === 0) {
      return res.status(400).json({ error: 'contact_ids array is required' });
    }
    
    const result = await db.execute(sql`
      UPDATE marketing.list_subscriptions
      SET status = 'unsubscribed', unsubscribed_at = NOW(), updated_at = NOW()
      WHERE list_id = ${id}::uuid AND contact_id = ANY(${contact_ids}::uuid[]) AND tenant_id = ${TENANT_ID}
      RETURNING *
    `);
    
    res.json({ message: `Successfully unsubscribed ${result.rows.length} contact(s)`, subscriptions: result.rows });
  } catch (error) {
    console.error('Error unsubscribing contacts:', error);
    res.status(500).json({ error: 'Failed to unsubscribe contacts' });
  }
});

// ========== TEMPLATES ==========

router.get('/templates', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.templates 
      WHERE tenant_id = ${TENANT_ID} 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

router.get('/templates/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.execute(sql`
      SELECT * FROM marketing.templates 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({ error: 'Failed to fetch template' });
  }
});

router.post('/templates', async (req: Request, res: Response) => {
  try {
    const { name, subject, html_body, text_body, blocks } = req.body;
    
    if (!name || !html_body) {
      return res.status(400).json({ error: 'Name and html_body are required' });
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.templates (tenant_id, name, subject, html_body, text_body, blocks)
      VALUES (${TENANT_ID}, ${name}, ${subject || null}, ${html_body}, ${text_body || null}, ${JSON.stringify(blocks || [])})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

router.put('/templates/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, subject, html_body, text_body, blocks } = req.body;
    
    const existingResult = await db.execute(sql`
      SELECT * FROM marketing.templates 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    const existing = existingResult.rows[0] as any;
    
    const result = await db.execute(sql`
      UPDATE marketing.templates 
      SET name = ${name !== undefined ? name : existing.name}, 
          subject = ${subject !== undefined ? subject : existing.subject}, 
          html_body = ${html_body !== undefined ? html_body : existing.html_body}, 
          text_body = ${text_body !== undefined ? text_body : existing.text_body}, 
          blocks = ${blocks !== undefined ? JSON.stringify(blocks) : existing.blocks},
          updated_at = NOW()
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
      RETURNING *
    `);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

router.delete('/templates/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const existingResult = await db.execute(sql`
      SELECT * FROM marketing.templates 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    await db.execute(sql`
      DELETE FROM marketing.templates 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

// ========== SEGMENTS ==========

router.get('/segments', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.segments 
      WHERE tenant_id = ${TENANT_ID} 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching segments:', error);
    res.status(500).json({ error: 'Failed to fetch segments' });
  }
});

router.post('/segments', async (req: Request, res: Response) => {
  try {
    const { name, description, filter_criteria } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.segments (tenant_id, name, description, filter_criteria)
      VALUES (${TENANT_ID}, ${name}, ${description || null}, ${JSON.stringify(filter_criteria || {})})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating segment:', error);
    res.status(500).json({ error: 'Failed to create segment' });
  }
});

router.delete('/segments/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await db.execute(sql`
      DELETE FROM marketing.segments 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID} 
      RETURNING id
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Segment not found' });
    }
    
    res.json({ message: 'Segment deleted successfully' });
  } catch (error) {
    console.error('Error deleting segment:', error);
    res.status(500).json({ error: 'Failed to delete segment' });
  }
});

// ========== CAMPAIGNS ==========

router.get('/campaigns', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE tenant_id = ${TENANT_ID} 
      ORDER BY created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({ error: 'Failed to fetch campaigns' });
  }
});

router.get('/campaigns/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching campaign:', error);
    res.status(500).json({ error: 'Failed to fetch campaign' });
  }
});

router.get('/campaigns/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const campaignResult = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    const statsResult = await db.execute(sql`
      SELECT 
        COUNT(*) as total_recipients,
        COUNT(CASE WHEN status IN ('sent', 'opened', 'clicked') THEN 1 END) as sent_count,
        COUNT(CASE WHEN status IN ('opened', 'clicked') THEN 1 END) as opened_count,
        COUNT(CASE WHEN status = 'clicked' THEN 1 END) as clicked_count,
        COUNT(CASE WHEN status = 'bounced' THEN 1 END) as bounced_count
      FROM marketing.campaign_recipients
      WHERE campaign_id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    const stats = statsResult.rows[0] as any;
    
    res.json({
      total_recipients: parseInt(stats.total_recipients),
      sent_count: parseInt(stats.sent_count),
      opened_count: parseInt(stats.opened_count),
      clicked_count: parseInt(stats.clicked_count),
      bounced_count: parseInt(stats.bounced_count)
    });
  } catch (error) {
    console.error('Error fetching campaign stats:', error);
    res.status(500).json({ error: 'Failed to fetch campaign stats' });
  }
});

router.post('/campaigns', async (req: Request, res: Response) => {
  try {
    const { name, subject, html_content, text_content, from_email, from_name, segment_id, template_id } = req.body;
    
    if (!name || !from_email) {
      return res.status(400).json({ error: 'Name and from_email are required' });
    }
    
    if (!template_id && !subject) {
      return res.status(400).json({ error: 'Either template_id or subject is required' });
    }
    
    const metadata: any = {};
    if (segment_id) {
      metadata.segment_id = segment_id;
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.campaigns 
      (tenant_id, name, subject, html_content, text_content, from_email, from_name, status, template_id, metadata)
      VALUES (${TENANT_ID}, ${name}, ${subject || null}, ${html_content || null}, ${text_content || null}, ${from_email}, ${from_name || null}, 'draft', ${template_id || null}, ${JSON.stringify(metadata)})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error creating campaign:', error);
    res.status(500).json({ error: 'Failed to create campaign' });
  }
});

router.put('/campaigns/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, subject, html_content, text_content, from_email, from_name, segment_id, template_id } = req.body;
    
    const campaignResult = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    const campaign = campaignResult.rows[0] as any;
    
    if (campaign.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft campaigns can be edited' });
    }
    
    const metadata: any = campaign.metadata || {};
    if (segment_id !== undefined) {
      metadata.segment_id = segment_id;
    }
    
    const result = await db.execute(sql`
      UPDATE marketing.campaigns 
      SET name = ${name !== undefined ? name : campaign.name}, 
          subject = ${subject !== undefined ? subject : campaign.subject}, 
          html_content = ${html_content !== undefined ? html_content : campaign.html_content}, 
          text_content = ${text_content !== undefined ? text_content : campaign.text_content}, 
          from_email = ${from_email !== undefined ? from_email : campaign.from_email}, 
          from_name = ${from_name !== undefined ? from_name : campaign.from_name},
          template_id = ${template_id !== undefined ? template_id : campaign.template_id},
          metadata = ${JSON.stringify(metadata)},
          updated_at = NOW()
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
      RETURNING *
    `);
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating campaign:', error);
    res.status(500).json({ error: 'Failed to update campaign' });
  }
});

router.post('/campaigns/:id/queue', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { segment_id } = req.body;
    
    const campaignResult = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    const campaign = campaignResult.rows[0] as any;
    const effectiveSegmentId = segment_id || campaign.metadata?.segment_id;
    
    if (!effectiveSegmentId) {
      return res.status(400).json({ error: 'segment_id is required' });
    }
    
    const segmentResult = await db.execute(sql`
      SELECT * FROM marketing.segments 
      WHERE id = ${effectiveSegmentId}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (segmentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Segment not found' });
    }
    
    const segment = segmentResult.rows[0] as any;
    const filterCriteria = segment.filter_criteria || {};
    
    let whereClause = `c.tenant_id = '${TENANT_ID}'`;
    let whereParams: any[] = [];
    
    if (Object.keys(filterCriteria).length > 0) {
      try {
        const built = buildWhereFromSegment(filterCriteria, 1);
        whereClause += ' AND ' + built.sql;
        whereParams = built.params;
      } catch (e) {
        console.error('Error building segment filter:', e);
      }
    }
    
    const contactsResult = await db.execute(sql`
      SELECT c.id
      FROM marketing.contacts c
      WHERE c.tenant_id = ${TENANT_ID}
        AND c.email NOT IN (SELECT email FROM marketing.suppressions)
        AND c.status = 'active'
    `);
    
    const contactIds = (contactsResult.rows as any[]).map((row: any) => row.id);
    
    if (contactIds.length > 0) {
      for (const contactId of contactIds) {
        await db.execute(sql`
          INSERT INTO marketing.campaign_recipients (tenant_id, campaign_id, contact_id, status)
          VALUES (${TENANT_ID}, ${id}::uuid, ${contactId}::uuid, 'pending')
          ON CONFLICT (campaign_id, contact_id) DO NOTHING
        `);
      }
    }
    
    await db.execute(sql`
      UPDATE marketing.campaigns 
      SET status = 'queued', updated_at = NOW()
      WHERE id = ${id}::uuid
    `);
    
    const countResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE campaign_id = ${id}::uuid
    `);
    
    res.json({ 
      ok: true, 
      campaign_id: id,
      recipients_queued: parseInt((countResult.rows[0] as any).count)
    });
  } catch (error) {
    console.error('Error queuing campaign:', error);
    res.status(500).json({ error: 'Failed to queue campaign' });
  }
});

router.delete('/campaigns/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const campaignResult = await db.execute(sql`
      SELECT * FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }
    
    const campaign = campaignResult.rows[0] as any;
    if (campaign.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft campaigns can be deleted' });
    }
    
    await db.execute(sql`
      DELETE FROM marketing.campaigns 
      WHERE id = ${id}::uuid AND tenant_id = ${TENANT_ID}
    `);
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting campaign:', error);
    res.status(500).json({ error: 'Failed to delete campaign' });
  }
});

// ========== ANALYTICS ==========

router.get('/analytics/overview', async (req: Request, res: Response) => {
  try {
    const range = req.query.range as string || '30d';
    const days = parseInt(range.replace('d', '')) || 30;
    const dateThreshold = new Date();
    dateThreshold.setDate(dateThreshold.getDate() - days);
    
    const totalContactsResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.contacts WHERE tenant_id = ${TENANT_ID}
    `);
    
    const emailsSentResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status IN ('sent', 'opened', 'clicked') AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const openedResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status IN ('opened', 'clicked') AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const bouncedResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status = 'bounced' AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const clickedResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status = 'clicked' AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const complainedResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status = 'complained' AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const deliveredResult = await db.execute(sql`
      SELECT COUNT(*) as count FROM marketing.campaign_recipients 
      WHERE tenant_id = ${TENANT_ID} AND status IN ('sent', 'opened', 'clicked') AND sent_at >= ${dateThreshold.toISOString()}
    `);
    
    const totalContacts = parseInt((totalContactsResult.rows[0] as any).count);
    const emailsSent = parseInt((emailsSentResult.rows[0] as any).count);
    const openedCount = parseInt((openedResult.rows[0] as any).count);
    const bouncedCount = parseInt((bouncedResult.rows[0] as any).count);
    const clickedCount = parseInt((clickedResult.rows[0] as any).count);
    const complainedCount = parseInt((complainedResult.rows[0] as any).count);
    const deliveredCount = parseInt((deliveredResult.rows[0] as any).count);
    
    const openRate = emailsSent > 0 ? (openedCount / emailsSent * 100).toFixed(2) : '0.00';
    const bounceRate = emailsSent > 0 ? (bouncedCount / emailsSent * 100).toFixed(2) : '0.00';
    const clickRate = emailsSent > 0 ? (clickedCount / emailsSent * 100).toFixed(2) : '0.00';
    const deliveryRate = emailsSent > 0 ? (deliveredCount / emailsSent * 100).toFixed(2) : '0.00';
    const complaintRate = emailsSent > 0 ? (complainedCount / emailsSent * 100).toFixed(2) : '0.00';
    
    res.json({
      total_contacts: totalContacts,
      emails_sent: emailsSent,
      emails_delivered: deliveredCount,
      emails_opened: openedCount,
      emails_clicked: clickedCount,
      emails_bounced: bouncedCount,
      emails_complained: complainedCount,
      open_rate: parseFloat(openRate),
      click_rate: parseFloat(clickRate),
      bounce_rate: parseFloat(bounceRate),
      delivery_rate: parseFloat(deliveryRate),
      complaint_rate: parseFloat(complaintRate),
      range_days: days
    });
  } catch (error) {
    console.error('Error fetching analytics overview:', error);
    res.status(500).json({ error: 'Failed to fetch analytics overview' });
  }
});

// ========== EMAIL WORKER STATUS ==========

router.get('/worker/status', async (_req: Request, res: Response) => {
  res.json(getWorkerStatus());
});

router.post('/worker/start', async (_req: Request, res: Response) => {
  startEmailWorker();
  res.json({ message: 'Email worker started', status: getWorkerStatus() });
});

router.post('/worker/stop', async (_req: Request, res: Response) => {
  stopEmailWorker();
  res.json({ message: 'Email worker stopped', status: getWorkerStatus() });
});

// ========== TEST EMAIL ==========

router.post('/email/send-test', async (req: Request, res: Response) => {
  try {
    const { to, subject, html, text, fromEmail, fromName, replyTo } = req.body;
    
    if (!to || !subject) {
      return res.status(400).json({ error: 'to and subject are required' });
    }
    
    if (!html && !text) {
      return res.status(400).json({ error: 'Either html or text content is required' });
    }
    
    const messageId = await sendEmail({ to, subject, html, text, fromEmail, fromName, replyTo });
    
    res.json({ ok: true, messageId });
  } catch (error) {
    console.error('Error sending test email:', error);
    res.status(500).json({ 
      error: 'Failed to send test email',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ========== SUPPRESSIONS ==========

router.get('/suppressions', async (_req: Request, res: Response) => {
  try {
    const result = await db.execute(sql`
      SELECT * FROM marketing.suppressions 
      ORDER BY created_at DESC
      LIMIT 500
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching suppressions:', error);
    res.status(500).json({ error: 'Failed to fetch suppressions' });
  }
});

router.post('/suppressions', async (req: Request, res: Response) => {
  try {
    const { email, reason, notes } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    
    const result = await db.execute(sql`
      INSERT INTO marketing.suppressions (tenant_id, email, reason, source, notes)
      VALUES (${TENANT_ID}, ${email.toLowerCase()}, ${reason || 'manual'}, 'admin', ${notes || null})
      ON CONFLICT (email) DO NOTHING
      RETURNING *
    `);
    
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Email already in suppression list' });
    }
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Error adding suppression:', error);
    res.status(500).json({ error: 'Failed to add suppression' });
  }
});

router.delete('/suppressions/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await db.execute(sql`
      DELETE FROM marketing.suppressions 
      WHERE id = ${id}::uuid 
      RETURNING id
    `);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Suppression not found' });
    }
    
    res.json({ message: 'Suppression removed successfully' });
  } catch (error) {
    console.error('Error removing suppression:', error);
    res.status(500).json({ error: 'Failed to remove suppression' });
  }
});

export default router;

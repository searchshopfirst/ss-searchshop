interface EmailEvent {
  type: 'sent' | 'delivered' | 'bounced' | 'failed' | 'opened' | 'clicked';
  emailType: 'saved_search_alert' | 'welcome' | 'lead_notification' | 'password_reset' | 'other';
  recipient: string;
  timestamp: Date;
  error?: string;
  metadata?: Record<string, any>;
}

interface EmailMonitorMetrics {
  deliveryStats: {
    totalSent: number;
    delivered: number;
    bounced: number;
    failed: number;
    deliveryRate: number;
  };
  emailTypeBreakdown: Record<string, {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    openRate: number;
    clickRate: number;
  }>;
  recentFailures: Array<{
    recipient: string;
    emailType: string;
    error: string;
    timestamp: Date;
  }>;
  savedSearchAlerts: {
    totalAlerts: number;
    successfulDeliveries: number;
    failedDeliveries: number;
    avgRecipientsPerAlert: number;
  };
}

// In-memory tracking
const emailEvents: EmailEvent[] = [];
const MAX_EMAIL_EVENTS = 5000;

export function trackEmail(event: Omit<EmailEvent, 'timestamp'>) {
  const emailEvent: EmailEvent = {
    ...event,
    timestamp: new Date()
  };

  emailEvents.push(emailEvent);

  // Keep only recent events
  if (emailEvents.length > MAX_EMAIL_EVENTS) {
    emailEvents.shift();
  }

  console.log(`[EMAIL MONITOR] ${event.type}: ${event.emailType} to ${event.recipient}`);
}

export function getEmailMetrics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): EmailMonitorMetrics {
  const now = new Date();
  const cutoffs = {
    hour: new Date(now.getTime() - 60 * 60 * 1000),
    day: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    week: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
    month: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  };

  const recentEvents = emailEvents.filter(e => e.timestamp >= cutoffs[timeRange]);

  // Delivery stats
  const totalSent = recentEvents.filter(e => e.type === 'sent').length;
  const delivered = recentEvents.filter(e => e.type === 'delivered').length;
  const bounced = recentEvents.filter(e => e.type === 'bounced').length;
  const failed = recentEvents.filter(e => e.type === 'failed').length;

  const deliveryStats = {
    totalSent,
    delivered,
    bounced,
    failed,
    deliveryRate: totalSent > 0 ? delivered / totalSent : 0
  };

  // Email type breakdown
  const emailTypes = ['saved_search_alert', 'welcome', 'lead_notification', 'password_reset', 'other'];
  const emailTypeBreakdown: Record<string, any> = {};

  for (const emailType of emailTypes) {
    const typeEvents = recentEvents.filter(e => e.emailType === emailType);
    const sent = typeEvents.filter(e => e.type === 'sent').length;
    const typeDelivered = typeEvents.filter(e => e.type === 'delivered').length;
    const opened = typeEvents.filter(e => e.type === 'opened').length;
    const clicked = typeEvents.filter(e => e.type === 'clicked').length;

    emailTypeBreakdown[emailType] = {
      sent,
      delivered: typeDelivered,
      opened,
      clicked,
      openRate: typeDelivered > 0 ? opened / typeDelivered : 0,
      clickRate: typeDelivered > 0 ? clicked / typeDelivered : 0
    };
  }

  // Recent failures
  const recentFailures = recentEvents
    .filter(e => e.type === 'failed' || e.type === 'bounced')
    .slice(-20)
    .map(e => ({
      recipient: e.recipient,
      emailType: e.emailType,
      error: e.error || 'Unknown error',
      timestamp: e.timestamp
    }));

  // Saved search alerts
  const alertEvents = recentEvents.filter(e => e.emailType === 'saved_search_alert');
  const savedSearchAlerts = {
    totalAlerts: alertEvents.filter(e => e.type === 'sent').length,
    successfulDeliveries: alertEvents.filter(e => e.type === 'delivered').length,
    failedDeliveries: alertEvents.filter(e => e.type === 'failed' || e.type === 'bounced').length,
    avgRecipientsPerAlert: 1 // Placeholder
  };

  return {
    deliveryStats,
    emailTypeBreakdown,
    recentFailures,
    savedSearchAlerts
  };
}

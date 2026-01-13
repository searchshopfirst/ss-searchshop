import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  return {
    apiKey: connectionSettings.settings.api_key,
    fromEmail: connectionSettings.settings.from_email
  };
}

// WARNING: Never cache this client.
// Access tokens expire, so a new client must be created each time.
export async function getUncachableResendClient() {
  const { apiKey, fromEmail } = await getCredentials();
  return {
    client: new Resend(apiKey),
    fromEmail: fromEmail || 'noreply@searchshop.com'
  };
}

interface Vehicle {
  id: string;
  year: number;
  make: string;
  model: string;
  price: number;
  city?: string;
  state?: string;
  images?: string[];
}

export async function sendNewMatchEmail(
  to: string,
  searchName: string,
  vehicles: Vehicle[],
  savedSearchId: string
) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const vehicleListHtml = vehicles.map(v => `
      <div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 12px 0;">
        <h3 style="margin: 0 0 8px 0; color: #111827;">${v.year} ${v.make} ${v.model}</h3>
        <p style="margin: 4px 0; font-size: 18px; font-weight: bold; color: #059669;">
          $${v.price.toLocaleString()}
        </p>
        ${v.city && v.state ? `
          <p style="margin: 4px 0; color: #6b7280; font-size: 14px;">
            ${v.city}, ${v.state}
          </p>
        ` : ''}
        <a href="${process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.replit.app` : 'http://localhost:5000'}/vehicle/${v.id}" 
           style="display: inline-block; margin-top: 12px; padding: 8px 16px; background: #059669; color: white; text-decoration: none; border-radius: 6px; font-size: 14px;">
          View Details
        </a>
      </div>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #374151; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 24px; border-radius: 8px; margin-bottom: 24px;">
            <h1 style="margin: 0; color: white; font-size: 24px;">New RVs Match Your Search!</h1>
            <p style="margin: 8px 0 0 0; color: #d1fae5; font-size: 14px;">Saved Search: "${searchName}"</p>
          </div>

          <p style="font-size: 16px; margin-bottom: 20px;">
            Good news! We found ${vehicles.length} ${vehicles.length === 1 ? 'new RV' : 'new RVs'} that match your search criteria.
          </p>

          ${vehicleListHtml}

          <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e7eb;">
            <p style="font-size: 14px; color: #6b7280; margin-bottom: 12px;">
              <a href="${process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.replit.app` : 'http://localhost:5000'}/saved-searches" 
                 style="color: #059669; text-decoration: none;">
                Manage your saved searches
              </a>
            </p>
            <p style="font-size: 12px; color: #9ca3af; margin: 4px 0;">
              You're receiving this email because you created a saved search alert on Searchshop RV.
            </p>
          </div>
        </body>
      </html>
    `;

    const result = await client.emails.send({
      from: fromEmail,
      to,
      subject: `${vehicles.length} New ${vehicles.length === 1 ? 'RV Matches' : 'RVs Match'} "${searchName}"`,
      html
    });

    return { success: true, messageId: result.data?.id };
  } catch (error) {
    console.error('Failed to send email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

export async function sendDailyDigestEmail(
  to: string,
  searches: Array<{
    searchName: string;
    vehicles: Vehicle[];
    savedSearchId: string;
  }>
) {
  try {
    const { client, fromEmail } = await getUncachableResendClient();
    
    const totalVehicles = searches.reduce((sum, s) => sum + s.vehicles.length, 0);
    
    const searchesHtml = searches.map(search => `
      <div style="margin-bottom: 32px;">
        <h2 style="color: #111827; font-size: 18px; margin: 0 0 16px 0; padding-bottom: 8px; border-bottom: 2px solid #059669;">
          ${search.searchName}
        </h2>
        ${search.vehicles.map(v => `
          <div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 12px 0;">
            <h3 style="margin: 0 0 8px 0; color: #111827; font-size: 16px;">${v.year} ${v.make} ${v.model}</h3>
            <p style="margin: 4px 0; font-size: 18px; font-weight: bold; color: #059669;">
              $${v.price.toLocaleString()}
            </p>
            ${v.city && v.state ? `
              <p style="margin: 4px 0; color: #6b7280; font-size: 14px;">
                ${v.city}, ${v.state}
              </p>
            ` : ''}
            <a href="${process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.replit.app` : 'http://localhost:5000'}/vehicle/${v.id}" 
               style="display: inline-block; margin-top: 12px; padding: 8px 16px; background: #059669; color: white; text-decoration: none; border-radius: 6px; font-size: 14px;">
              View Details
            </a>
          </div>
        `).join('')}
      </div>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #374151; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #059669 0%, #047857 100%); padding: 24px; border-radius: 8px; margin-bottom: 24px;">
            <h1 style="margin: 0; color: white; font-size: 24px;">Your Daily RV Search Digest</h1>
            <p style="margin: 8px 0 0 0; color: #d1fae5; font-size: 14px;">${totalVehicles} new ${totalVehicles === 1 ? 'match' : 'matches'} across ${searches.length} ${searches.length === 1 ? 'search' : 'searches'}</p>
          </div>

          ${searchesHtml}

          <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #e5e7eb;">
            <p style="font-size: 14px; color: #6b7280; margin-bottom: 12px;">
              <a href="${process.env.REPL_SLUG ? `https://${process.env.REPL_SLUG}.replit.app` : 'http://localhost:5000'}/saved-searches" 
                 style="color: #059669; text-decoration: none;">
                Manage your saved searches
              </a>
            </p>
            <p style="font-size: 12px; color: #9ca3af; margin: 4px 0;">
              You're receiving this daily digest because you have active search alerts on Searchshop RV.
            </p>
          </div>
        </body>
      </html>
    `;

    const result = await client.emails.send({
      from: fromEmail,
      to,
      subject: `Your Daily RV Digest - ${totalVehicles} New ${totalVehicles === 1 ? 'Match' : 'Matches'}`,
      html
    });

    return { success: true, messageId: result.data?.id };
  } catch (error) {
    console.error('Failed to send daily digest:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

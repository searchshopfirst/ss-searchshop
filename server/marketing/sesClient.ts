import { SESClient, SendEmailCommand, SendEmailCommandInput } from '@aws-sdk/client-ses';

const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || 'placeholder-access-key';
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || 'placeholder-secret-key';
const SES_SENDER = process.env.SES_SENDER || 'noreply@example.com';

const sesClient = new SESClient({
  region: AWS_REGION,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
  },
});

export interface SendEmailParams {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  fromEmail?: string;
  fromName?: string;
  replyTo?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<string> {
  const {
    to,
    subject,
    html,
    text,
    fromEmail = SES_SENDER,
    fromName,
    replyTo,
  } = params;

  if (!html && !text) {
    throw new Error('Either html or text content must be provided');
  }

  const toAddresses = Array.isArray(to) ? to : [to];
  const fromAddress = fromName ? `${fromName} <${fromEmail}>` : fromEmail;

  const emailParams: SendEmailCommandInput = {
    Source: fromAddress,
    Destination: {
      ToAddresses: toAddresses,
    },
    Message: {
      Subject: {
        Data: subject,
        Charset: 'UTF-8',
      },
      Body: {
        ...(html && {
          Html: {
            Data: html,
            Charset: 'UTF-8',
          },
        }),
        ...(text && {
          Text: {
            Data: text,
            Charset: 'UTF-8',
          },
        }),
      },
    },
    ...(replyTo && {
      ReplyToAddresses: [replyTo],
    }),
  };

  try {
    const command = new SendEmailCommand(emailParams);
    const response = await sesClient.send(command);
    const messageId = response.MessageId || 'unknown';
    console.log(`[EMAIL MARKETING] Email sent successfully. MessageId: ${messageId}`);
    return messageId;
  } catch (error) {
    console.error('[EMAIL MARKETING] Failed to send email:', error);
    throw new Error(`Failed to send email: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export { sesClient, SES_SENDER };

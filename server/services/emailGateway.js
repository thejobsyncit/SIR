import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Robust Email Gateway for The Revival International
 * - Singleton SMTP connection pooling (prevents rapid connection churn)
 * - Rate limiting (max 1 email per 2 seconds, safeguards Zoho anti-abuse thresholds)
 * - Automatic prevention of self-looping MX bounces (stripping sender from to/bcc)
 * - Compliant RFC 2822 headers with unique Message-IDs
 * - Automatic secondary fallback (Gmail / secondary SMTP)
 */

let _primaryTransporter = null;
let _secondaryTransporter = null;
let _lastDispatchTime = 0;
const MIN_DISPATCH_INTERVAL_MS = 1500; // Minimum 1.5s between consecutive outgoing emails

/**
 * Returns or initializes the pooled primary Zoho SMTP transporter
 */
export const getPrimaryTransporter = () => {
  if (_primaryTransporter) return _primaryTransporter;

  const host = process.env.SMTP_HOST || 'smtp.zoho.in';
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = (process.env.SMTP_USER || process.env.SMTP_EMAIL || 'enquiry@therevivalinternational.com').trim();
  const pass = (process.env.SMTP_PASS || process.env.SMTP_APP_PASSWORD || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!pass) return null;

  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  _primaryTransporter = nodemailer.createTransport({
    pool: !isServerless,
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    ...(isServerless ? {} : { maxConnections: 1, maxMessages: 100, rateDelta: 2000, rateLimit: 1 }),
    tls: { rejectUnauthorized: false, minVersion: 'TLSv1.2' }
  });

  return _primaryTransporter;
};

/**
 * Returns or initializes the secondary fallback transporter (e.g. Gmail)
 */
export const getSecondaryTransporter = () => {
  if (_secondaryTransporter) return _secondaryTransporter;

  const fallbackUser = (process.env.FALLBACK_SMTP_USER || process.env.GMAIL_USER || 'thejobsyncit@gmail.com').trim();
  const fallbackPass = (process.env.FALLBACK_SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  if (!fallbackPass || !fallbackUser) return null;

  _secondaryTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: fallbackUser, pass: fallbackPass }
  });

  return _secondaryTransporter;
};

/**
 * Sanitizes recipients list to prevent duplicate addresses and internal self-loops
 */
export const sanitizeRecipients = (recipients, senderEmail) => {
  if (!recipients) return [];
  const list = Array.isArray(recipients) ? recipients : String(recipients).split(',');
  const senderClean = (senderEmail || '').toLowerCase().trim();
  const seen = new Set();
  const result = [];

  list.forEach(r => {
    const clean = String(r || '').toLowerCase().trim();
    if (clean && clean.includes('@') && !seen.has(clean)) {
      seen.add(clean);
      // Omit self-addressing when sender equals recipient (prevents Zoho anti-spam loop traps)
      if (clean !== senderClean) {
        result.push(clean);
      }
    }
  });

  return result;
};

/**
 * Safe throttled sequential dispatcher ensuring spacing between consecutive sends
 */
const throttleDispatch = async () => {
  const now = Date.now();
  const diff = now - _lastDispatchTime;
  if (diff < MIN_DISPATCH_INTERVAL_MS) {
    const delay = MIN_DISPATCH_INTERVAL_MS - diff;
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  _lastDispatchTime = Date.now();
};

/**
 * Dispatches an email with strict anti-blocking safeguards, compliant headers,
 * and automatic fallback.
 */
export const safeSendMail = async (options = {}) => {
  const defaultSender = (process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || process.env.SMTP_EMAIL || 'enquiry@therevivalinternational.com').trim();
  const senderEmail = defaultSender;

  // 1. Sanitize 'to' recipients (never include the sender's own address in 'to')
  const testOverride = String(process.env.TEST_MAIL_OVERRIDE || '').trim().toLowerCase();
  const toList = testOverride && testOverride.includes('@')
    ? [testOverride]
    : sanitizeRecipients(options.to, senderEmail);
  if (testOverride && testOverride.includes('@')) {
    console.log(`[Mail Gateway] TEST_MAIL_OVERRIDE active -> redirecting email (originally to: ${options.to}) to ${testOverride}`);
  }
  if (toList.length === 0) {
    // If 'to' was only the sender itself (e.g. an admin alert), send to admin gmail instead
    toList.push('revivalinternational5@gmail.com');
  }

  // 2. Sanitize 'bcc' recipients
  let bccList = [];
  if (options.bcc) {
    bccList = sanitizeRecipients(options.bcc, senderEmail);
    // Remove anyone already in 'to'
    bccList = bccList.filter(b => !toList.includes(b));
  }

  // 3. Generate unique RFC 2822 compliant Message-ID
  const domain = 'therevivalinternational.com';
  const uniqueToken = `${Date.now()}.${Math.random().toString(36).substring(2, 10)}`;
  const messageId = `<${uniqueToken}@${domain}>`;

  const finalMailOptions = {
    ...options,
    from: options.from || `"The Revival International" <${senderEmail}>`,
    to: toList.join(', '),
    bcc: bccList.length > 0 ? bccList.join(', ') : undefined,
    replyTo: options.replyTo || senderEmail,
    headers: {
      'Message-ID': messageId,
      'Date': new Date().toUTCString(),
      'X-Mailer': 'The Revival International Mail Gateway',
      'X-Auto-Response-Suppress': 'OOF, AutoReply',
      ...(options.headers || {})
    }
  };

  // 4. Rate-limited execution
  await throttleDispatch();

  // 5. Try Primary Transporter (Zoho) with transient socket retry
  const primary = getPrimaryTransporter();
  if (primary) {
    try {
      const result = await primary.sendMail(finalMailOptions);
      return {
        success: true,
        messageId: result.messageId || messageId,
        provider: 'zoho'
      };
    } catch (primaryErr) {
      console.warn('[Mail Gateway] Primary dispatch notice:', primaryErr.message);

      if (/socket disconnected|ECONNRESET|ETIMEDOUT|EPIPE/i.test(primaryErr.message || '')) {
        _primaryTransporter = null;
        try {
          const freshPrimary = getPrimaryTransporter();
          if (freshPrimary) {
            const retryResult = await freshPrimary.sendMail(finalMailOptions);
            return {
              success: true,
              messageId: retryResult.messageId || messageId,
              provider: 'zoho-retry'
            };
          }
        } catch (retryErr) {
          console.warn('[Mail Gateway] Primary retry failed:', retryErr.message);
        }
      }

      if (primaryErr.message && primaryErr.message.includes('UnblockMe')) {
        console.error('[CRITICAL ZOHO BLOCK]: Zoho outgoing SMTP is locked due to unusual sending activity. The admin MUST unblock at https://mail.zoho.in/UnblockMe');
      }

      // Try Secondary Transporter (Gmail) if available
      const secondary = getSecondaryTransporter();
      if (secondary) {
        try {
          const fallbackSender = (process.env.FALLBACK_SMTP_USER || process.env.GMAIL_USER || 'thejobsyncit@gmail.com').trim();
          console.log('[Mail Gateway] Attempting delivery via secondary transporter:', fallbackSender);
          const fallbackOptions = {
            ...finalMailOptions,
            from: `"The Revival International" <${fallbackSender}>`
          };
          const secResult = await secondary.sendMail(fallbackOptions);
          return {
            success: true,
            messageId: secResult.messageId || messageId,
            provider: 'gmail-fallback'
          };
        } catch (secErr) {
          console.error('[Mail Gateway] Secondary fallback failed:', secErr.message);
        }
      }

      throw primaryErr;
    }
  }

  // If no SMTP configured: use Ethereal in development, or fail explicitly in production
  if (process.env.NODE_ENV !== 'production') {
    try {
      const testAccount = await nodemailer.createTestAccount();
      const etherealTransporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: { user: testAccount.user, pass: testAccount.pass }
      });
      const ethResult = await etherealTransporter.sendMail(finalMailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(ethResult) || '';
      console.log('[Mail Gateway] Ethereal dev email sent:', previewUrl || ethResult.messageId);
      return {
        success: true,
        provider: 'ethereal',
        messageId: ethResult.messageId || messageId,
        previewUrl
      };
    } catch (ethErr) {
      console.warn('[Mail Gateway] Ethereal fallback unavailable, simulating in dev:', ethErr.message);
      return {
        success: true,
        simulated: true,
        messageId: `sim-${Date.now()}`
      };
    }
  }

  throw new Error('SMTP credentials not configured (SMTP_USER / SMTP_PASS or SMTP_APP_PASSWORD missing).');
};

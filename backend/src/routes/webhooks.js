const express = require('express');
const crypto = require('crypto');
const { webhooks } = require('@polar-sh/sdk/2026-10');
const { WebhookEvent } = require('../models');
const { handlePolarEvent } = require('../services/billing');
const { applyDeliveryStatus } = require('../services/notifications');

const router = express.Router();

// IMPORTANT: this route needs the RAW body (not parsed JSON), because the signature is calculated
// over the exact bytes Polar sent. app.js mounts it BEFORE express.json().
router.post('/polar', express.raw({ type: 'application/json' }), async (req, res) => {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ message: 'POLAR_WEBHOOK_SECRET is not set in backend/.env' });

  const webhookId = req.header('webhook-id') ?? '';

  // 1) Verify the signature. Anyone can POST to a public URL, so nothing is trusted before this.
  let event;
  try {
    event = await webhooks.validateEvent(
      req.body,
      {
        'webhook-id': webhookId,
        'webhook-timestamp': req.header('webhook-timestamp') ?? '',
        'webhook-signature': req.header('webhook-signature') ?? '',
      },
      secret
    );
  } catch (err) {
    if (err instanceof webhooks.PolarWebhookVerificationError) return res.status(403).end();
    if (err instanceof webhooks.PolarWebhookUnknownTypeError) return res.status(202).end(); // new event type: do not retry
    if (err instanceof webhooks.PolarWebhookError) return res.status(400).end();
    throw err;
  }

  // 2) Store the event first. The unique {source, eventId} index makes this idempotent:
  //    Polar re-sends the same webhook-id on every retry, so a duplicate insert is skipped.
  let record;
  try {
    record = await WebhookEvent.create({
      source: 'polar',
      eventId: webhookId,
      type: event.type,
      payload: JSON.parse(req.body.toString('utf8')),
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    record = await WebhookEvent.findOne({ source: 'polar', eventId: webhookId });
    if (record?.processed) return res.status(200).json({ received: true, duplicate: true });
    // an earlier attempt failed halfway: fall through and process it again
  }

  // 3) Process it. A failure returns 500 so Polar retries later.
  try {
    const outcome = await handlePolarEvent(event);
    const set = { processed: true, processedAt: new Date(), error: outcome.note };
    if (outcome.businessId) set.businessId = outcome.businessId;
    await WebhookEvent.updateOne({ _id: record._id }, { $set: set });
    res.status(202).json({ received: true });
  } catch (err) {
    console.error('Polar webhook processing failed:', err);
    await WebhookEvent.updateOne({ _id: record._id }, { $set: { error: err.message } });
    res.status(500).json({ message: 'Processing failed, please retry' });
  }
});

// ---------------------------------------------------------------------------------------------
// WhatsApp (Meta) delivery receipts
// ---------------------------------------------------------------------------------------------
const sameText = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Meta signs the RAW body with the app secret: header "X-Hub-Signature-256: sha256=<hex>"
function validSignature(rawBody, header, appSecret) {
  if (!header || !header.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return sameText(header.slice('sha256='.length), expected);
}

// One-time handshake when you save the callback URL in the Meta dashboard
router.get('/whatsapp', (req, res) => {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (verifyToken && mode === 'subscribe' && typeof token === 'string' && sameText(token, verifyToken)) {
    return res.status(200).type('text/plain').send(String(challenge));
  }
  res.status(403).end();
});

router.post('/whatsapp', express.raw({ type: 'application/json' }), async (req, res) => {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return res.status(503).json({ message: 'WHATSAPP_APP_SECRET is not set in backend/.env' });
  if (!Buffer.isBuffer(req.body) || !validSignature(req.body, req.header('x-hub-signature-256'), appSecret)) {
    return res.status(403).end();
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).end();
  }

  // Meta also sends incoming customer messages here; we only use delivery statuses.
  const statuses = (payload.entry || []).flatMap((e) =>
    (e.changes || []).flatMap((c) => c.value?.statuses || [])
  );
  try {
    for (const status of statuses) await applyDeliveryStatus(status);
    res.status(200).end();
  } catch (err) {
    console.error('WhatsApp webhook processing failed:', err);
    res.status(500).end(); // Meta will retry
  }
});

module.exports = router;

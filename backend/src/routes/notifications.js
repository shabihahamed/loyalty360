const express = require('express');
const { z } = require('zod');
const { Customer, Notification } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyCustomer, summarize } = require('../services/notifications');
const { objectId } = require('../validators/common');
const { tenantQuery } = require('../utils/tenant');
const { parsePagination, queryString } = require('../utils/pagination');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('owner', 'cashier'));

const STATUSES = ['queued', 'sent', 'delivered', 'read', 'failed', 'skipped'];

// Message log for this business, newest first. Optional: ?status=failed
router.get('/', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const status = queryString(req.query.status);
  if (status && !STATUSES.includes(status)) throw new HttpError(400, 'Invalid status');
  const query = tenantQuery(req, status ? { status } : {});
  const [notifications, total] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('customerId', 'name phone').lean(),
    Notification.countDocuments(query),
  ]);
  res.json({ page, limit, total, notifications });
});

// WhatsApp only lets a business send free text inside 24 hours after the customer last wrote to it.
// This sends the pre-approved "hello_world" template to start that conversation; once the customer
// replies, normal messages can be delivered.
router.post(
  '/open-conversation',
  authorize('owner'),
  validate(z.object({ customerId: objectId })),
  async (req, res) => {
    const customer = await Customer.findOne(tenantQuery(req, { _id: req.body.customerId })).lean();
    if (!customer) throw new HttpError(404, 'Customer not found');
    const notification = await notifyCustomer({
      business: req.business,
      customer,
      type: 'other',
      template: { name: 'hello_world', language: 'en_US' },
    });
    res.status(201).json({ notification: summarize(notification) });
  }
);

module.exports = router;

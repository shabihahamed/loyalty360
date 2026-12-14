// Requiring this file registers every model, so Mongoose creates the collections and indexes.
module.exports = {
  Business: require('./Business'),
  User: require('./User'),
  Customer: require('./Customer'),
  LoyaltyAccount: require('./LoyaltyAccount'),
  Transaction: require('./Transaction'),
  Reward: require('./Reward'),
  Redemption: require('./Redemption'),
  Subscription: require('./Subscription'),
  Payment: require('./Payment'),
  Notification: require('./Notification'),
  WebhookEvent: require('./WebhookEvent'),
};

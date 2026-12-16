// Messaging providers. The rest of the app only calls sendText / sendTemplate,
// so the provider can be swapped without touching any business logic.

const apiBase = () => process.env.WHATSAPP_API_BASE || 'https://graph.facebook.com';
const apiVersion = () => process.env.WHATSAPP_API_VERSION || 'v23.0';

// "+94771234567" -> "94771234567" (WhatsApp wants digits with the country code)
const toWhatsAppNumber = (phone) => String(phone).replace(/\D/g, '');

// Values copied from Meta's dashboard often carry invisible characters (direction marks,
// zero-width spaces). They break URLs and tokens, so every credential is cleaned first.
const INVISIBLE = /[\s\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const cleanSecret = (value) => String(value ?? '').replace(INVISIBLE, '').replace(/^["']|["']$/g, '');

async function callMessagesApi(payload) {
  const token = cleanSecret(process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = cleanSecret(process.env.WHATSAPP_PHONE_NUMBER_ID);
  if (!token || !phoneNumberId) {
    throw new Error('WhatsApp is not configured (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID missing)');
  }
  if (!/^\d+$/.test(phoneNumberId)) {
    throw new Error('WHATSAPP_PHONE_NUMBER_ID must contain only digits (copy the "Phone number ID", not the account ID)');
  }

  const res = await fetch(`${apiBase()}/${apiVersion()}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...payload }),
    signal: AbortSignal.timeout(8000), // never let a slow Meta API freeze the cashier's screen
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const e = data.error || {};
    throw new Error(`WhatsApp API error ${e.code ?? res.status}: ${e.message ?? res.statusText}`);
  }
  const providerMessageId = data.messages?.[0]?.id;
  if (!providerMessageId) throw new Error('WhatsApp API did not return a message id');
  return { providerMessageId };
}

const whatsappProvider = {
  name: 'whatsapp',
  sendText: (to, body) =>
    callMessagesApi({ to: toWhatsAppNumber(to), type: 'text', text: { preview_url: false, body } }),
  sendTemplate: (to, name, languageCode = 'en_US') =>
    callMessagesApi({ to: toWhatsAppNumber(to), type: 'template', template: { name, language: { code: languageCode } } }),
};

// Safe default: prints the message instead of sending it. Notifications are labelled "console".
const consoleProvider = {
  name: 'console',
  sendText: async (to, body) => {
    console.log(`[messaging:console] to=${to} text="${body}"`);
    return { providerMessageId: `console_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
  },
  sendTemplate: async (to, name) => {
    console.log(`[messaging:console] to=${to} template=${name}`);
    return { providerMessageId: `console_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
  },
};

function getProvider() {
  return process.env.MESSAGING_PROVIDER === 'whatsapp' ? whatsappProvider : consoleProvider;
}

module.exports = { getProvider, toWhatsAppNumber };

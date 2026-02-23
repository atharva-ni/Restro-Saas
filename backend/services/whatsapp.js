const axios = require('axios');
const logger = require('./logger');

const WHATSAPP_API_VERSION = 'v18.0';
const WHATSAPP_BASE_URL = `https://graph.facebook.com/${WHATSAPP_API_VERSION}`;

// ───────────── INTERNAL SENDER ─────────────

async function sendRequest(url, accessToken, payload, phoneNumberId, to) {
  try {
    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    logger.info('WhatsApp message sent', {
      to,
      phoneNumberId,
      messageId: response.data?.messages?.[0]?.id,
    });

    return response.data;
  } catch (error) {
    const errData = error.response?.data || error.message;
    logger.error('Failed to send WhatsApp message', {
      to,
      phoneNumberId,
      error: errData,
    });

    throw new Error(`WhatsApp send failed: ${JSON.stringify(errData)}`);
  }
}

// ───────────── TEXT MESSAGE ─────────────

async function sendMessage(phoneNumberId, accessToken, to, message) {
  const url = `${WHATSAPP_BASE_URL}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body: message },
  };

  return sendRequest(url, accessToken, payload, phoneNumberId, to);
}

// ───────────── BUTTON MESSAGE (MAX 3) ─────────────

async function sendButtons(phoneNumberId, accessToken, to, bodyText, buttons) {
  const url = `${WHATSAPP_BASE_URL}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: buttons.map((btn) => ({
          type: 'reply',
          reply: {
            id: btn.id,
            title: btn.title,
          },
        })),
      },
    },
  };

  return sendRequest(url, accessToken, payload, phoneNumberId, to);
}

// ───────────── LIST MESSAGE (UP TO 10 ROWS) ─────────────

async function sendList(phoneNumberId, accessToken, to, bodyText, sections) {
  const url = `${WHATSAPP_BASE_URL}/${phoneNumberId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: bodyText },
      action: {
        button: 'Select Time',
        sections,
      },
    },
  };

  return sendRequest(url, accessToken, payload, phoneNumberId, to);
}

// ───────────── PARSE INCOMING ─────────────

function parseIncomingMessage(body) {
  try {
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;

    if (!value?.messages?.length) return null;

    const message = value.messages[0];
    const contact = value.contacts?.[0];

    return {
      messageId: message.id,
      from: message.from,
      type: message.type,
      text: message.text?.body || null,
      buttonId:
        message.interactive?.button_reply?.id ||
        message.interactive?.list_reply?.id ||
        null,
      timestamp: message.timestamp,
      contactName: contact?.profile?.name || 'Customer',
    };
  } catch (err) {
    logger.error('Failed to parse WhatsApp message', {
      error: err.message,
    });
    return null;
  }
}

module.exports = {
  sendMessage,
  sendButtons,
  sendList,
  parseIncomingMessage,
};
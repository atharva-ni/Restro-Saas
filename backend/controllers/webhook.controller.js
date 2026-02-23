const supabase = require('../services/supabase');
const { parseIncomingMessage } = require('../services/whatsapp');
const { handleMessage } = require('../services/conversation');
const logger = require('../services/logger');

/**
 * GET /webhook/:restaurantId
 * Meta webhook verification
 */
async function verifyWebhook(req, res) {
  const { restaurantId } = req.params;
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    logger.info('Webhook verified', { restaurantId });
    return res.status(200).send(challenge);
  }

  logger.warn('Webhook verification failed', { restaurantId, token });
  res.sendStatus(403);
}

/**
 * POST /webhook/:restaurantId
 * Incoming WhatsApp message
 */
async function receiveMessage(req, res) {
  // IMPORTANT: Respond immediately
  res.sendStatus(200);

  const { restaurantId } = req.params;
  const body = req.body;

  if (body.object !== 'whatsapp_business_account') return;

  try {
    // Fetch restaurant
    const { data: restaurant, error } = await supabase
      .from('restaurants')
      .select('id, name, whatsapp_phone_number_id, access_token, is_active')
      .eq('id', restaurantId)
      .eq('is_active', true)
      .single();

    if (error || !restaurant) {
      logger.warn('Webhook for unknown/inactive restaurant', { restaurantId });
      return;
    }

    const message = parseIncomingMessage(body);

    if (!message) {
      logger.debug('No message in webhook payload', { restaurantId });
      return;
    }

    logger.info('Incoming WhatsApp message', {
      restaurantId,
      from: message.from,
      type: message.type,
      text: message.text,
      buttonId: message.buttonId,
    });

    // Allow BOTH text and interactive button replies
    if (message.type === 'text' || message.type === 'interactive') {
      await handleMessage(
        restaurant,
        message.from,
        message.text,
        message.contactName,
        message.buttonId
      );
    } else {
      logger.debug('Ignoring unsupported message type', {
        restaurantId,
        type: message.type,
      });
    }
  } catch (err) {
    logger.error('Error processing webhook', {
      restaurantId,
      error: err.message,
      stack: err.stack,
    });
  }
}

module.exports = { verifyWebhook, receiveMessage };
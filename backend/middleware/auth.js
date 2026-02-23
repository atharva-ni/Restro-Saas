const supabase = require('../services/supabase');
const logger = require('../services/logger');

/**
 * Verifies the Supabase JWT from Authorization header.
 * Attaches req.user (Supabase auth user) and req.restaurant.
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // Verify the JWT with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    }

    // Fetch restaurant profile linked to this auth user
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, email, plan_type, is_active, whatsapp_phone_number_id')
      .eq('auth_user_id', user.id)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(401).json({ error: 'Unauthorized: Restaurant profile not found' });
    }

    if (!restaurant.is_active) {
      return res.status(403).json({ error: 'Account is inactive. Please contact support.' });
    }

    req.user = user;
    req.restaurant = restaurant;
    next();
  } catch (err) {
    logger.error('Auth middleware error', { error: err.message });
    return res.status(500).json({ error: 'Internal authentication error' });
  }
}

module.exports = authMiddleware;

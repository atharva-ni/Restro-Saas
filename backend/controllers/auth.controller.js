const supabase = require('../services/supabase');
const logger = require('../services/logger');

/**
 * POST /api/auth/register
 * Creates a Supabase Auth user, then creates restaurant + subscription rows.
 */
async function register(req, res, next) {
  try {
    const { name, email, password, whatsappPhoneNumberId, accessToken } = req.body;

    if (!name || !email || !password || !whatsappPhoneNumberId || !accessToken) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // 1. Create Supabase Auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // auto-confirm for MVP; set false in prod to require email verification
    });

    if (authError) {
      if (authError.message.includes('already registered')) {
        return res.status(409).json({ error: 'Email already registered' });
      }
      throw authError;
    }

    const authUserId = authData.user.id;

    // 2. Create restaurant profile
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .insert({
        auth_user_id: authUserId,
        name,
        email,
        whatsapp_phone_number_id: whatsappPhoneNumberId,
        access_token: accessToken,
        plan_type: 'FREE',
      })
      .select('id, name, email, plan_type, created_at')
      .single();

    if (restaurantError) throw restaurantError;

    // 3. Create default subscription
    await supabase.from('subscriptions').insert({
      restaurant_id: restaurant.id,
      plan_type: 'FREE',
      status: 'ACTIVE',
    });

    // 4. Sign in to get session token for immediate use
    const { data: sessionData, error: sessionError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (sessionError) throw sessionError;

    logger.info('Restaurant registered', { restaurantId: restaurant.id, email });

    res.status(201).json({
      token: sessionData.session.access_token,
      refreshToken: sessionData.session.refresh_token,
      restaurant,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Fetch restaurant profile
    const { data: restaurant, error: restaurantError } = await supabase
      .from('restaurants')
      .select('id, name, email, plan_type, is_active, created_at')
      .eq('auth_user_id', data.user.id)
      .single();

    if (restaurantError || !restaurant) {
      return res.status(404).json({ error: 'Restaurant profile not found' });
    }

    if (!restaurant.is_active) {
      return res.status(403).json({ error: 'Account is inactive' });
    }

    logger.info('Restaurant logged in', { restaurantId: restaurant.id });

    res.json({
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
      restaurant,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/refresh
 * Refreshes access token using refresh token
 */
async function refreshToken(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });

    if (error) return res.status(401).json({ error: 'Invalid refresh token' });

    res.json({
      token: data.session.access_token,
      refreshToken: data.session.refresh_token,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/auth/me
 */
async function me(req, res) {
  res.json({ restaurant: req.restaurant, user: { id: req.user.id, email: req.user.email } });
}

module.exports = { register, login, refreshToken, me };

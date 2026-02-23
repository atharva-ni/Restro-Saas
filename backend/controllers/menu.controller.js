const supabase = require('../services/supabase');
const logger = require('../services/logger');

/**
 * GET /api/menu?date=YYYY-MM-DD
 * Returns menu for a given date (defaults to today)
 */
async function getMenu(req, res, next) {
  try {
    const restaurantId = req.restaurant.id;
    const date = req.query.date || new Date().toISOString().split('T')[0];

    const { data: menu, error } = await supabase
      .from('menus')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('date', date)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    res.json({ menu });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/menu/all
 * Last 30 menus
 */
async function getAllMenus(req, res, next) {
  try {
    const { data: menus, error } = await supabase
      .from('menus')
      .select('*')
      .eq('restaurant_id', req.restaurant.id)
      .eq('is_active', true)
      .order('date', { ascending: false })
      .limit(30);

    if (error) throw error;
    res.json({ menus });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/menu
 * Create or update menu for a date
 */
async function upsertMenu(req, res, next) {
  try {
    const { date, items } = req.body;
    const restaurantId = req.restaurant.id;

    if (!date || !Array.isArray(items)) {
      return res.status(400).json({ error: 'date (YYYY-MM-DD) and items (array) are required' });
    }

    const { data: menu, error } = await supabase
      .from('menus')
      .upsert(
        { restaurant_id: restaurantId, date, items, is_active: true },
        { onConflict: 'restaurant_id,date' }
      )
      .select()
      .single();

    if (error) throw error;

    logger.info('Menu upserted', { restaurantId, date, itemCount: items.length });
    res.json({ menu });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/menu/:id
 * Soft-deletes a menu
 */
async function deleteMenu(req, res, next) {
  try {
    const { id } = req.params;
    const restaurantId = req.restaurant.id;

    const { error } = await supabase
      .from('menus')
      .update({ is_active: false })
      .eq('id', id)
      .eq('restaurant_id', restaurantId);

    if (error) throw error;
    res.json({ message: 'Menu deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMenu, getAllMenus, upsertMenu, deleteMenu };

const supabase = require('../services/supabase');
const logger = require('../services/logger');

/**
 * GET /api/reservations
 * Paginated list with optional status and date filters
 */
async function getReservations(req, res, next) {
  try {
    const restaurantId = req.restaurant.id;
    const { status, date, page = 1, limit = 20 } = req.query;
    const from = (parseInt(page) - 1) * parseInt(limit);
    const to = from + parseInt(limit) - 1;

    let query = supabase
      .from('reservations')
      .select('*', { count: 'exact' })
      .eq('restaurant_id', restaurantId)
      .order('date', { ascending: false })
      .order('time', { ascending: true })
      .range(from, to);

    if (status) query = query.eq('status', status);
    if (date) query = query.eq('date', date);

    const { data: reservations, count, error } = await query;

    if (error) throw error;

    res.json({
      reservations,
      total: count,
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/reservations/:id/status
 */
async function updateReservationStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const restaurantId = req.restaurant.id;

    const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const { data, error } = await supabase
      .from('reservations')
      .update({ status })
      .eq('id', id)
      .eq('restaurant_id', restaurantId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Reservation not found' });

    logger.info('Reservation status updated', { id, status });
    res.json({ reservation: data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/reservations/stats
 */
async function getStats(req, res, next) {
  try {
    const restaurantId = req.restaurant.id;
    const today = new Date().toISOString().split('T')[0];

    const [todayRes, pendingRes, confirmedRes, totalRes] = await Promise.all([
      supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('restaurant_id', restaurantId).eq('date', today),
      supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('restaurant_id', restaurantId).eq('status', 'PENDING'),
      supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('restaurant_id', restaurantId).eq('status', 'CONFIRMED'),
      supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('restaurant_id', restaurantId),
    ]);

    res.json({
      stats: {
        totalToday: todayRes.count || 0,
        totalPending: pendingRes.count || 0,
        totalConfirmed: confirmedRes.count || 0,
        totalAll: totalRes.count || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getReservations, updateReservationStatus, getStats };

const express = require('express');
const { getReservations, updateReservationStatus, getStats } = require('../controllers/reservation.controller');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', getReservations);
router.get('/stats', getStats);
router.patch('/:id/status', updateReservationStatus);

module.exports = router;

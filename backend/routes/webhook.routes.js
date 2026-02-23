const express = require('express');
const { verifyWebhook, receiveMessage } = require('../controllers/webhook.controller');

const router = express.Router();

router.get('/:restaurantId', verifyWebhook);
router.post('/:restaurantId', receiveMessage);

module.exports = router;

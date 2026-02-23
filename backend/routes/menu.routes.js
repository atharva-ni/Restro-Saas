const express = require('express');
const { getMenu, getAllMenus, upsertMenu, deleteMenu } = require('../controllers/menu.controller');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', getMenu);
router.get('/all', getAllMenus);
router.post('/', upsertMenu);
router.delete('/:id', deleteMenu);

module.exports = router;

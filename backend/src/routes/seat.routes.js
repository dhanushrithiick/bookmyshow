const express = require('express');
const router = express.Router();
const { getSeatSnapshot } = require('../controllers/seat.controller');

router.get('/:showId/seats', getSeatSnapshot);

module.exports = router;

const express = require('express');
const router = express.Router();
const { holdSeat, confirmBooking ,cancelHold} = require('../controllers/booking.controller');

router.post('/confirm', confirmBooking);
router.post('/hold', holdSeat);
router.post('/cancel', cancelHold);


module.exports = router;

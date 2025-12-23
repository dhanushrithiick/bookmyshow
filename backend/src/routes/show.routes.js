const express = require('express');
const router = express.Router();

const {
  createShow,
  seedSeats,
  getShows
} = require('../controllers/show.controller');

// ✅ ADD THIS
router.get('/', getShows);

// existing routes
router.post('/', createShow);
router.post('/:showId/seats', seedSeats);

module.exports = router;

const pool = require('../config/mysql');
const redis = require('../config/redis');

exports.getSeatSnapshot = async (req, res) => {
  try {
    const { showId } = req.params;

    // 1️⃣ Fetch seats from MySQL
    const [seats] = await pool.query(
      'SELECT seat_number, status FROM seats WHERE show_id = ?',
      [showId]
    );

    // 2️⃣ Fetch HELD seats from Redis
    const keys = await redis.keys(`hold:${showId}:*`);
    const heldSeats = keys.map(k => k.split(':')[2]);

    // 3️⃣ Merge result
    const snapshot = seats.map(seat => {
      if (seat.status === 'BOOKED') {
        return { seat: seat.seat_number, status: 'BOOKED' };
      }
      if (heldSeats.includes(seat.seat_number)) {
        return { seat: seat.seat_number, status: 'HELD' };
      }
      return { seat: seat.seat_number, status: 'AVAILABLE' };
    });

    res.json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

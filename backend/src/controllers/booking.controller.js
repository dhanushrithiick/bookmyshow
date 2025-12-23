const { v4: uuidv4 } = require('uuid');
const pool = require('../config/mysql');
const redis = require('../config/redis');

/**
 * HOLD SEAT
 */
exports.holdSeat = async (req, res) => {
  const { showId, seat, user } = req.body;
  const io = req.app.get('io');

  const lockKey = `lock:${showId}:${seat}`;
  const holdKey = `hold:${showId}:${seat}`;
  const bookingId = uuidv4();

  const HOLD_TTL_SECONDS = 300;

  try {
    const lock = await redis.set(lockKey, user, {
      NX: true,
      PX: 3000
    });

    if (!lock) {
      return res.status(409).json({ message: 'Seat is being processed' });
    }

    const alreadyHeld = await redis.get(holdKey);
    if (alreadyHeld) {
      return res.status(409).json({ message: 'Seat already held' });
    }

    const [rows] = await pool.query(
      'SELECT status FROM seats WHERE show_id=? AND seat_number=?',
      [showId, seat]
    );

    if (rows.length === 0 || rows[0].status === 'BOOKED') {
      return res.status(409).json({ message: 'Seat already booked' });
    }

    await pool.query(
      'INSERT INTO bookings (id, show_id, seat_number, user_name, status) VALUES (?, ?, ?, ?, ?)',
      [bookingId, showId, seat, user, 'HELD']
    );

    await redis.set(holdKey, bookingId, { EX: HOLD_TTL_SECONDS });

    const expiresAt = new Date(Date.now() + HOLD_TTL_SECONDS * 1000);

    // ✅ ROOM EMIT
    io.to(`show:${showId}`).emit('SEAT_UPDATE', {
      seat,
      status: 'HELD'
    });

    res.json({ bookingId, expiresAt });

  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    await redis.del(lockKey);
  }
};

/**
 * CONFIRM BOOKING
 */
exports.confirmBooking = async (req, res) => {
  const { bookingId } = req.body;
  const io = req.app.get('io');
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [[booking]] = await conn.query(
      'SELECT * FROM bookings WHERE id=? AND status="HELD"',
      [bookingId]
    );

    if (!booking) {
      await conn.rollback();
      return res.status(400).json({ message: 'Invalid or expired booking' });
    }

    const holdKey = `hold:${booking.show_id}:${booking.seat_number}`;
    const holdExists = await redis.get(holdKey);

    if (!holdExists) {
      await conn.rollback();
      return res.status(400).json({ message: 'Hold expired' });
    }

    await conn.query(
      'SELECT * FROM seats WHERE show_id=? AND seat_number=? FOR UPDATE',
      [booking.show_id, booking.seat_number]
    );

    await conn.query(
      'UPDATE seats SET status="BOOKED", booked_by=?, booked_at=NOW() WHERE show_id=? AND seat_number=?',
      [booking.user_name, booking.show_id, booking.seat_number]
    );

    await conn.query(
      'UPDATE bookings SET status="CONFIRMED" WHERE id=?',
      [bookingId]
    );

    await conn.commit();
    await redis.del(holdKey);

    // ✅ ROOM EMIT
    io.to(`show:${booking.show_id}`).emit('SEAT_UPDATE', {
      seat: booking.seat_number,
      status: 'BOOKED'
    });

    res.json({ message: 'Booking confirmed' });

  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
};

/**
 * CANCEL HOLD
 */
exports.cancelHold = async (req, res) => {
  const { bookingId } = req.body;
  const io = req.app.get('io');

  try {
    const [[booking]] = await pool.query(
      'SELECT * FROM bookings WHERE id=? AND status="HELD"',
      [bookingId]
    );

    if (!booking) {
      return res.status(400).json({ message: 'Invalid booking' });
    }

    const holdKey = `hold:${booking.show_id}:${booking.seat_number}`;

    await redis.del(holdKey);

    await pool.query(
      'UPDATE bookings SET status="CANCELLED" WHERE id=?',
      [bookingId]
    );

    // ✅ ROOM EMIT
    io.to(`show:${booking.show_id}`).emit('SEAT_UPDATE', {
      seat: booking.seat_number,
      status: 'AVAILABLE'
    });

    res.json({ message: 'Hold cancelled' });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

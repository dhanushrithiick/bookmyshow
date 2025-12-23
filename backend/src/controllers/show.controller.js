const { v4: uuidv4 } = require('uuid');
const pool = require('../config/mysql');

exports.createShow = async (req, res) => {
  try {
    const { movieName, showTime } = req.body;
    const showId = uuidv4();

    await pool.query(
      'INSERT INTO shows (id, movie_name, show_time) VALUES (?, ?, ?)',
      [showId, movieName, showTime]
    );

    res.status(201).json({ showId, message: 'Show created' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.seedSeats = async (req, res) => {
  try {
    const { showId } = req.params;
    const count = parseInt(req.query.count || 30);

    const values = [];
    for (let i = 1; i <= count; i++) {
      values.push([
        uuidv4(),
        showId,
        `A${i}`,
        'AVAILABLE'
      ]);
    }

    await pool.query(
      'INSERT INTO seats (id, show_id, seat_number, status) VALUES ?',
      [values]
    );

    res.json({ message: `${count} seats created` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getShows = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, movie_name, show_time FROM shows ORDER BY show_time'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

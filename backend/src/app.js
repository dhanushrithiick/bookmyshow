const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/shows', require('./routes/show.routes'));
app.use('/shows', require('./routes/seat.routes'));
app.use('/bookings', require('./routes/booking.routes'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'BMS Backend' });
});

module.exports = app;

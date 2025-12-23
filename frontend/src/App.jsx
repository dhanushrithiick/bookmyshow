import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { getShows, getSeats } from './api/testapi';
import './App.css';

/* 🔌 Single socket connection */
const socket = io('http://localhost:3000');

function App() {
  const [shows, setShows] = useState([]);
  const [selectedShowId, setSelectedShowId] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [userName, setUserName] = useState('');
  const [bookingId, setBookingId] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  /* ---------------- LOAD SHOWS (SAFE) ---------------- */
  useEffect(() => {
    const loadShows = async () => {
      try {
        const data = await getShows();
        setShows(data);
      } catch (err) {
        console.error(err);
        setStatusMsg('❌ Failed to load shows');
      }
    };

    loadShows();
  }, []);

  /* ---------------- LOAD SEATS (SAFE) ---------------- */
  useEffect(() => {
    if (!selectedShowId) return;

    const loadSeats = async () => {
      try {
        const data = await getSeats(selectedShowId);
        setSeats(data);
      } catch (err) {
        console.error(err);
        setStatusMsg('❌ Failed to load seats');
      }
    };

    loadSeats();
  }, [selectedShowId]);

  /* ---------------- JOIN / LEAVE SOCKET ROOM ---------------- */
  useEffect(() => {
    if (!selectedShowId) return;

    socket.emit('JOIN_SHOW', selectedShowId);

    return () => {
      socket.emit('LEAVE_SHOW', selectedShowId);
    };
  }, [selectedShowId]);

  /* ---------------- SOCKET SEAT UPDATES ---------------- */
  useEffect(() => {
    const handleSeatUpdate = ({ seat, status }) => {
      setSeats(prev =>
        prev.map(s => (s.seat === seat ? { ...s, status } : s))
      );
    };

    socket.on('SEAT_UPDATE', handleSeatUpdate);

    return () => {
      socket.off('SEAT_UPDATE', handleSeatUpdate);
    };
  }, []);

  /* ---------------- HOLD TIMER ---------------- */
  useEffect(() => {
    if (!expiresAt) return;

    const timer = setInterval(() => {
      const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setTimeLeft(diff);

      if (diff === 0) {
        setStatusMsg('❌ Seat hold expired');
        setBookingId(null);
        setSelectedSeat(null);
        setExpiresAt(null);
        setUserName('');
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  /* ---------------- HOLD SEAT ---------------- */
  const holdSeat = async () => {
    try {
      setStatusMsg('⏳ Holding seat...');

      const res = await fetch('http://localhost:3000/bookings/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          showId: selectedShowId,
          seat: selectedSeat,
          user: userName
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setBookingId(data.bookingId);
      setExpiresAt(new Date(data.expiresAt).getTime());
      setStatusMsg('🎟 Seat held');
    } catch (err) {
      setStatusMsg(`❌ ${err.message}`);
    }
  };

  /* ---------------- CONFIRM BOOKING ---------------- */
  const confirmBooking = async () => {
    try {
      setStatusMsg('💳 Processing payment...');

      const res = await fetch('http://localhost:3000/bookings/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setBookingId(null);
      setSelectedSeat(null);
      setExpiresAt(null);
      setStatusMsg('✅ Booking confirmed');
    } catch (err) {
      setStatusMsg(`❌ ${err.message}`);
    }
  };

  /* ---------------- CANCEL HOLD ---------------- */
  const cancelHold = async () => {
    try {
      await fetch('http://localhost:3000/bookings/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId })
      });

      setBookingId(null);
      setSelectedSeat(null);
      setExpiresAt(null);
      setStatusMsg('❌ Hold cancelled');
    } catch {
      setStatusMsg('❌ Failed to cancel hold');
    }
  };

  /* ---------------- UI ---------------- */
  return (
    <div className="app">
      <h1>Book My Show</h1>

      {statusMsg && <p className="status">{statusMsg}</p>}

      <p><strong>Shows loaded:</strong> {shows.length}</p>

      {/* SHOWS */}
      <div className="shows">
        {shows.map(show => (
          <div
            key={show.id}
            className={`show-card ${selectedShowId === show.id ? 'active' : ''}`}
            onClick={() => {
              setSelectedShowId(show.id);
              setSeats([]);
              setSelectedSeat(null);
              setBookingId(null);
              setStatusMsg('');
            }}
          >
            <h3>{show.movie_name}</h3>
            <p>{new Date(show.show_time).toLocaleString()}</p>
          </div>
        ))}
      </div>

      {/* SEATS */}
      <div className="seat-grid">
        {seats.map(seat => (
          <div
            key={seat.seat}
            className={`seat ${seat.status.toLowerCase()} ${
              selectedSeat === seat.seat ? 'selected' : ''
            }`}
            onClick={() => {
              if (seat.status === 'AVAILABLE' && !bookingId) {
                setSelectedSeat(seat.seat);
              }
            }}
          >
            {seat.seat}
          </div>
        ))}
      </div>

      {/* HOLD */}
      {selectedSeat && !bookingId && (
        <div className="hold-box">
          <input
            placeholder="Your name"
            value={userName}
            onChange={e => setUserName(e.target.value)}
          />
          <button disabled={!userName} onClick={holdSeat}>
            Hold Seat
          </button>
        </div>
      )}

      {/* CONFIRM */}
      {bookingId && (
        <div className="hold-box">
          <p>⏳ Time left: {timeLeft}s</p>
          <button onClick={confirmBooking}>Confirm</button>
          <button onClick={cancelHold}>Cancel</button>
        </div>
      )}
    </div>
  );
}

export default App;

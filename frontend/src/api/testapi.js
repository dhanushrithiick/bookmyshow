const BASE_URL = 'http://localhost:3000';

/* HEALTH CHECK */
export async function healthCheck() {
  const res = await fetch(`${BASE_URL}/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

/* GET SHOWS */
export async function getShows() {
  const res = await fetch(`${BASE_URL}/shows`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to fetch shows');
  }
  return res.json();
}

/* GET SEATS */
export async function getSeats(showId) {
  const res = await fetch(`${BASE_URL}/shows/${showId}/seats`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Failed to fetch seats');
  }
  return res.json();
}

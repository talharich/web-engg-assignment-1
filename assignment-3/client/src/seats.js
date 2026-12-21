// Seat layout shared by the seat map and tickets. Same rule as seatLabel() on the server.
// Up to 16 seats: lab benches of 4. Up to 30: rows of 6. Bigger rooms: rows of 12. Row A is at the front.

export function seatGrid(capacity) {
  const cols = capacity <= 16 ? 4 : capacity <= 30 ? 6 : 12;
  return { cols, rows: Math.ceil(capacity / cols), aisleAfter: cols / 2 };
}

export function seatLabel(n, capacity) {
  const { cols } = seatGrid(capacity);
  return `${String.fromCharCode(65 + Math.floor((n - 1) / cols))}${((n - 1) % cols) + 1}`;
}

export const seatRow = (label) => label.replace(/\d+$/, '');
export const seatNumber = (label) => label.replace(/^[A-Z]+/, '');

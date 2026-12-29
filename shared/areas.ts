// Approximate centres of Abuja districts. Used to group facilities and demand signals
// into areas for equity analysis. These are approximate reference points, not boundaries.
export const AREAS: { name: string; lat: number; lng: number }[] = [
  { name: "Garki", lat: 9.0357, lng: 7.4898 },
  { name: "Wuse", lat: 9.0765, lng: 7.4721 },
  { name: "Maitama", lat: 9.095, lng: 7.49 },
  { name: "Asokoro", lat: 9.026, lng: 7.53 },
  { name: "Gwarinpa", lat: 9.11, lng: 7.4 },
  { name: "Kubwa", lat: 9.1567, lng: 7.34 },
  { name: "Jabi", lat: 9.065, lng: 7.415 },
  { name: "Utako", lat: 9.07, lng: 7.44 },
  { name: "Dutse", lat: 9.14, lng: 7.37 },
  { name: "Nyanya", lat: 9.04, lng: 7.58 },
  { name: "Lugbe", lat: 8.99, lng: 7.37 },
  { name: "Galadimawa", lat: 8.99, lng: 7.425 },
  { name: "Gwagwalada", lat: 8.943, lng: 7.083 },
  { name: "Kuje", lat: 8.88, lng: 7.23 },
  { name: "Bwari", lat: 9.28, lng: 7.38 },
  { name: "Karshi", lat: 8.83, lng: 7.57 },
];

export function nearestArea(lat: number, lng: number): string {
  let best = AREAS[0];
  let bestD = Infinity;
  for (const a of AREAS) {
    const d = (a.lat - lat) ** 2 + (a.lng - lng) ** 2;
    if (d < bestD) { bestD = d; best = a; }
  }
  return best.name;
}

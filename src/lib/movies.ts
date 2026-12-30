import { CinemaHall, MovieItem, SeatTier } from '../types';

export const PURNIA_CINEMAS: CinemaHall[] = [
  {
    id: 'cin-miraj-purnia',
    name: 'Miraj Cinemas, Purnia',
    locality: 'NH-31, Zero Mile Road',
    address: 'City Mall Complex, Near Zero Mile, Purnia 854304',
    screens: ['Audi 1 · Dolby', 'Audi 2 · 3D', 'Audi 3 · Gold'],
    showtimes: ['10:15 AM', '01:30 PM', '04:45 PM', '07:45 PM', '10:30 PM'],
  },
  {
    id: 'cin-fun-purnia',
    name: 'Fun Cinemas Multiplex',
    locality: 'Bhatta Bazaar',
    address: 'Station Road Plaza, Bhatta Bazaar, Purnia 854301',
    screens: ['Screen 1 · Laser', 'Screen 2 · 2D'],
    showtimes: ['09:45 AM', '12:50 PM', '03:55 PM', '07:00 PM', '09:50 PM'],
  },
  {
    id: 'cin-chitramandir',
    name: 'Chitramandir Deluxe',
    locality: 'Line Bazaar',
    address: 'Main Chowk, Line Bazaar, Purnia 854301',
    screens: ['Hall A · AC', 'Hall B · Balcony'],
    showtimes: ['11:00 AM', '02:15 PM', '05:30 PM', '08:40 PM'],
  },
  {
    id: 'cin-rupbani',
    name: 'Rupbani Talkies',
    locality: 'Khushkibagh',
    address: 'Rambagh Link Road, Khushkibagh, Purnia 854305',
    screens: ['Main Screen · Dolby'],
    showtimes: ['10:30 AM', '01:45 PM', '05:00 PM', '08:15 PM'],
  },
];

export const PURNIA_MOVIES: MovieItem[] = [
  {
    id: 'mov-raat-ka-raja',
    title: 'Raat Ka Sikandar',
    titleHi: 'रात का सिकंदर',
    language: 'Hindi',
    genre: 'Action · Thriller',
    duration: '2h 28m',
    certificate: 'U/A',
    rating: 8.7,
    formats: ['2D', 'Dolby Atmos'],
    posterUrl: '/src/assets/images/movie_poster_action_1798635039454.jpg',
    synopsis:
      'An undercover officer returns to the neon-lit streets on one stormy night to dismantle an underground syndicate and protect his city.',
    basePrice: 180,
  },
  {
    id: 'mov-ghat-pe-ishq',
    title: 'Ghat Pe Ishq',
    titleHi: 'घाट पे इश्क़',
    language: 'Hindi · Maithili',
    genre: 'Romance · Drama',
    duration: '2h 14m',
    certificate: 'U',
    rating: 8.4,
    formats: ['2D'],
    posterUrl: '/src/assets/images/movie_poster_romance_1798635039410.jpg',
    synopsis:
      'Set along glowing riverside ghats during autumn festivities, two childhood friends reunite over letters left unfinished a decade ago.',
    basePrice: 150,
  },
  {
    id: 'mov-shaadi-mein-hungama',
    title: 'Purnia Wali Shaadi',
    titleHi: 'पूर्णिया वाली शादी',
    language: 'Hindi · Bhojpuri',
    genre: 'Comedy · Family',
    duration: '2h 06m',
    certificate: 'U',
    rating: 8.9,
    formats: ['2D'],
    posterUrl: '/src/assets/images/movie_poster_comedy_1798635039194.jpg',
    synopsis:
      'When two rival families accidentally book the same courtyard for back-to-back weddings, non-stop laughter and marigold chaos unfold.',
    basePrice: 140,
  },
  {
    id: 'mov-swarn-dwar',
    title: 'Swarn Dwar',
    titleHi: 'स्वर्ण द्वार',
    language: 'Hindi · 3D Dub',
    genre: 'Sci-Fi · Fantasy',
    duration: '2h 42m',
    certificate: 'U/A',
    rating: 9.1,
    formats: ['2D', '3D', 'Dolby Atmos'],
    posterUrl: '/src/assets/images/movie_poster_scifi_1798635039385.jpg',
    synopsis:
      'Astronomers uncover an ancient golden gateway hidden high in the Himalayas that opens a portal to forgotten star maps and timeless legends.',
    basePrice: 200,
  },
];

export const SEAT_ROWS: Array<{ row: string; tier: SeatTier; multiplier: number; seats: number }> = [
  { row: 'A', tier: 'Recliner', multiplier: 1.9, seats: 6 },
  { row: 'B', tier: 'Gold', multiplier: 1.35, seats: 8 },
  { row: 'C', tier: 'Gold', multiplier: 1.35, seats: 8 },
  { row: 'D', tier: 'Silver', multiplier: 1.0, seats: 8 },
  { row: 'E', tier: 'Silver', multiplier: 1.0, seats: 8 },
];

export function getSeatPrice(basePrice: number, tier: SeatTier): number {
  const rowMeta = SEAT_ROWS.find((r) => r.tier === tier);
  const mult = rowMeta ? rowMeta.multiplier : 1;
  return Math.round((basePrice * mult) / 10) * 10;
}

export function getConvenienceFee(seatCount: number): number {
  return seatCount * 20;
}

export function getUpcomingShowDates(count = 5): Array<{ iso: string; day: string; dateNum: string; label: string }> {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const out: Array<{ iso: string; day: string; dateNum: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const day = i === 0 ? 'Today' : i === 1 ? 'Tmrw' : days[d.getDay()];
    const dateNum = `${d.getDate()} ${months[d.getMonth()]}`;
    out.push({ iso, day, dateNum, label: `${day}, ${dateNum}` });
  }
  return out;
}

// Deterministic occupied seats per movie + cinema + date + time so layout stays consistent on reload
export function getBookedSeatSet(seedKey: string): Set<string> {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  const taken = new Set<string>();
  SEAT_ROWS.forEach((r, rIdx) => {
    for (let s = 1; s <= r.seats; s++) {
      const bit = ((hash + rIdx * 17 + s * 29) % 11);
      if (bit === 0 || bit === 5) {
        taken.add(`${r.row}${s}`);
      }
    }
  });
  return taken;
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Film,
  MapPin,
  Smartphone,
  Star,
  Ticket,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  CinemaHall,
  Language,
  MovieBooking,
  MovieItem,
  PaymentMethod,
  PaymentStatus,
  SeatTier,
} from '../types';
import {
  PURNIA_CINEMAS,
  PURNIA_MOVIES,
  SEAT_ROWS,
  getBookedSeatSet,
  getConvenienceFee,
  getSeatPrice,
  getUpcomingShowDates,
} from '../lib/movies';
import { fetchPaymentConfig, PaymentGatewayConfig, runRazorpayPayment } from '../lib/payments';

interface MovieBookingViewProps {
  isSignedIn: boolean;
  language: Language;
  defaultName?: string;
  defaultPhone?: string;
  bookings: MovieBooking[];
  onSignIn: () => void;
  onCreateBooking: (payload: Omit<MovieBooking, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onCancelBooking: (booking: MovieBooking) => Promise<void>;
}

export const MovieBookingView: React.FC<MovieBookingViewProps> = ({
  isSignedIn,
  language,
  defaultName = '',
  defaultPhone = '',
  bookings,
  onSignIn,
  onCreateBooking,
  onCancelBooking,
}) => {
  const showDates = useMemo(() => getUpcomingShowDates(5), []);
  const [tab, setTab] = useState<'browse' | 'tickets'>('browse');
  const [selectedMovie, setSelectedMovie] = useState<MovieItem>(PURNIA_MOVIES[0]);
  const [selectedCinema, setSelectedCinema] = useState<CinemaHall>(PURNIA_CINEMAS[0]);
  const [selectedDate, setSelectedDate] = useState(showDates[0].iso);
  const [selectedTime, setSelectedTime] = useState(PURNIA_CINEMAS[0].showtimes[2]);
  const [selectedFormat, setSelectedFormat] = useState(PURNIA_MOVIES[0].formats[0]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerPhone, setCustomerPhone] = useState(defaultPhone);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiRef, setUpiRef] = useState('');
  const [payConfig, setPayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (defaultName && !customerName) setCustomerName(defaultName);
    if (defaultPhone && !customerPhone) setCustomerPhone(defaultPhone);
  }, [defaultName, defaultPhone, customerName, customerPhone]);

  useEffect(() => {
    fetchPaymentConfig().then(setPayConfig);
  }, []);

  const bookedSeats = useMemo(
    () =>
      getBookedSeatSet(`${selectedMovie.id}|${selectedCinema.id}|${selectedDate}|${selectedTime}`),
    [selectedMovie.id, selectedCinema.id, selectedDate, selectedTime]
  );

  // Merge seats already booked by the user for the exact same show
  const myTakenSeats = useMemo(() => {
    const s = new Set<string>();
    bookings
      .filter(
        (b) =>
          b.status === 'confirmed' &&
          b.movieId === selectedMovie.id &&
          b.cinemaId === selectedCinema.id &&
          b.showDate === selectedDate &&
          b.showTime === selectedTime
      )
      .forEach((b) => b.seats.forEach((seat) => s.add(seat)));
    return s;
  }, [bookings, selectedMovie.id, selectedCinema.id, selectedDate, selectedTime]);

  const isSeatTaken = (seatId: string) => bookedSeats.has(seatId) || myTakenSeats.has(seatId);

  const toggleSeat = (seatId: string) => {
    setError('');
    if (isSeatTaken(seatId)) return;
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) return prev.filter((id) => id !== seatId);
      if (prev.length >= 6) {
        setError('Maximum 6 seats can be booked in a single order.');
        return prev;
      }
      return [...prev, seatId].sort();
    });
  };

  const getTierForSeat = (seatId: string): SeatTier => {
    const rowLetter = seatId.charAt(0);
    return SEAT_ROWS.find((r) => r.row === rowLetter)?.tier || 'Silver';
  };

  const ticketSubtotal = selectedSeats.reduce(
    (sum, seatId) => sum + getSeatPrice(selectedMovie.basePrice, getTierForSeat(seatId)),
    0
  );
  const convenienceFee = getConvenienceFee(selectedSeats.length);
  const totalAmount = ticketSubtotal + convenienceFee;

  const primaryTier: SeatTier =
    selectedSeats.length > 0 ? getTierForSeat(selectedSeats[0]) : 'Gold';

  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(
    payConfig?.upiVpa || 'apnabasket.purnia@upi'
  )}&pn=${encodeURIComponent(payConfig?.merchantName || 'APNA BASKET')}&am=${totalAmount.toFixed(
    2
  )}&cu=INR&tn=${encodeURIComponent(`Movie Ticket: ${selectedMovie.title}`)}`;

  const handleSelectMovie = (movie: MovieItem) => {
    setSelectedMovie(movie);
    setSelectedFormat(movie.formats[0]);
    setSelectedSeats([]);
    setError('');
    setSuccessMsg('');
  };

  const handleSelectCinema = (cinema: CinemaHall) => {
    setSelectedCinema(cinema);
    setSelectedTime(cinema.showtimes[0]);
    setSelectedSeats([]);
    setError('');
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (selectedSeats.length === 0) {
      setError('Please select at least 1 seat from the theater map.');
      return;
    }
    if (!customerName.trim() || customerPhone.trim().length < 10) {
      setError('Enter your full name and a valid 10-digit mobile number for the ticket pass.');
      return;
    }
    if (paymentMethod === 'UPI' && upiRef.trim().length < 6) {
      setError('Complete payment in your UPI app and enter the UTR / reference ID.');
      return;
    }
    if (paymentMethod === 'RAZORPAY' && !payConfig?.razorpayConfigured) {
      setError('Razorpay live keys are not configured yet. Please use UPI or Pay at Counter.');
      return;
    }

    setBookingBusy(true);
    try {
      let paymentStatus: PaymentStatus = 'pending';
      let paymentRef: string | undefined = undefined;
      const bookingCode = `ABM${String(Date.now()).slice(-6)}`;

      if (paymentMethod === 'RAZORPAY') {
        const verified = await runRazorpayPayment({
          amountInRupees: totalAmount,
          receipt: bookingCode,
          description: `${selectedMovie.title} (${selectedSeats.join(', ')})`,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
        });
        paymentStatus = 'paid';
        paymentRef = verified.paymentId;
      } else if (paymentMethod === 'UPI') {
        paymentStatus = 'pending';
        paymentRef = upiRef.trim();
      }

      await onCreateBooking({
        bookingCode,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        movieId: selectedMovie.id,
        movieTitle: selectedMovie.title,
        posterUrl: selectedMovie.posterUrl,
        cinemaId: selectedCinema.id,
        cinemaName: selectedCinema.name,
        cinemaAddress: selectedCinema.address,
        showDate: selectedDate,
        showTime: selectedTime,
        format: selectedFormat,
        seats: selectedSeats,
        seatTier: primaryTier,
        ticketSubtotal,
        convenienceFee,
        totalAmount,
        paymentMethod,
        paymentStatus,
        ...(paymentRef ? { paymentRef } : {}),
        status: 'confirmed',
      });

      setSelectedSeats([]);
      setUpiRef('');
      setSuccessMsg(`Ticket #${bookingCode} booked! Show your digital pass at ${selectedCinema.name}.`);
      setTab('tickets');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book movie tickets. Please try again.');
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#24060E] via-[#3B0A18] to-[#6B1228] text-white rounded-3xl p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#F4D078] uppercase tracking-wider inline-flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5" />
            {language === 'hi' ? 'पूर्णिया सिनेमा टिकट' : 'Purnia Cinema Tickets'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-extrabold">
            {language === 'hi' ? 'मूवी टिकट बुक करें' : 'Book Movie Tickets'}
          </h2>
          <p className="text-xs text-white/80">
            Miraj Cinemas, Fun Cinemas, Chitramandir Deluxe & Rupbani Talkies — instant digital pass.
          </p>
        </div>

        <div className="flex gap-1.5 bg-white/10 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              tab === 'browse' ? 'bg-[#FAF6F0] text-[#3B0A18]' : 'text-white/85 hover:text-white'
            }`}
          >
            Now Showing
          </button>
          <button
            type="button"
            onClick={() => setTab('tickets')}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition inline-flex items-center gap-1.5 ${
              tab === 'tickets' ? 'bg-[#FAF6F0] text-[#3B0A18]' : 'text-white/85 hover:text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            My Tickets ({bookings.length})
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="rounded-2xl bg-[#0E7C47]/10 border border-[#0E7C47]/30 text-[#0E7C47] px-4 py-3 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {tab === 'tickets' ? (
        <div className="space-y-4">
          {!isSignedIn ? (
            <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center max-w-lg mx-auto">
              <Ticket className="w-10 h-10 text-[#6B1228] mx-auto mb-3" />
              <p className="font-display text-xl font-bold text-[#1F1215]">Sign in to View Tickets</p>
              <p className="text-xs text-[#6B5A5E] mt-1 mb-4">
                Your confirmed Purnia movie passes and booking history sync across devices.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 rounded-xl bg-[#3B0A18] text-white text-xs font-bold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 border border-[#EAE0D5] text-center">
              <Film className="w-10 h-10 text-[#9A878C] mx-auto mb-3" />
              <p className="font-semibold text-[#1F1215]">No movie tickets booked yet</p>
              <button
                type="button"
                onClick={() => setTab('browse')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#0E7C47] text-white text-xs font-bold cursor-pointer"
              >
                Browse Shows
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-3xl border border-[#EAE0D5] overflow-hidden shadow-xs flex flex-col"
                >
                  <div className="p-4 flex gap-3.5 items-start">
                    <img
                      src={b.posterUrl}
                      alt={b.movieTitle}
                      className="w-20 h-28 rounded-xl object-cover shrink-0 bg-[#24060E]"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-[#1F1215] truncate">
                          {b.movieTitle}
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase shrink-0 ${
                            b.status === 'confirmed'
                              ? 'bg-[#0E7C47]/10 text-[#0E7C47]'
                              : 'bg-[#871C36]/10 text-[#871C36]'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B5A5E] inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{b.cinemaName}</span>
                      </p>
                      <p className="text-xs text-[#4F3E42] font-semibold">
                        {b.showDate} · {b.showTime} · {b.format}
                      </p>
                      <p className="text-xs text-[#3B0A18] font-bold">
                        Seats: {b.seats.join(', ')} ({b.seatTier})
                      </p>
                    </div>
                  </div>
                  <div className="px-4 py-3 bg-[#FAF6F0] border-t border-dashed border-[#D8CBBF] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-mono font-bold text-[#24060E]">{b.bookingCode}</p>
                      <p className="text-[11px] text-[#6B5A5E] tabular-nums">
                        ₹{b.totalAmount} · {b.paymentMethod} ({b.paymentStatus})
                      </p>
                    </div>
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onCancelBooking(b);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Unable to cancel ticket.');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#871C36]/30 text-[#871C36] font-bold cursor-pointer hover:bg-[#871C36]/8"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Movie Cards & Showtime Picker */}
          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PURNIA_MOVIES.map((m) => {
                const active = selectedMovie.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMovie(m)}
                    className={`text-left rounded-2xl overflow-hidden bg-white border-2 transition cursor-pointer ${
                      active
                        ? 'border-[#3B0A18] shadow-lg ring-2 ring-[#D9A441]/60'
                        : 'border-[#EAE0D5] hover:border-[#CBBCAE]'
                    }`}
                  >
                    <div className="relative aspect-[2/3] bg-[#24060E]">
                      <img
                        src={m.posterUrl}
                        alt={m.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 text-[#F4D078] text-[10px] font-bold inline-flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 fill-current" />
                        {m.rating}
                      </span>
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-white/90 text-[#24060E] text-[10px] font-bold">
                        {m.certificate}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="font-display font-bold text-xs text-[#1F1215] truncate">
                        {language === 'hi' ? m.titleHi : m.title}
                      </p>
                      <p className="text-[11px] text-[#7A656B] truncate">{m.genre}</p>
                      <p className="text-[11px] font-bold text-[#0E7C47] mt-0.5 tabular-nums">
                        From ₹{m.basePrice}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Movie Info + Cinema + Showtimes */}
            <div className="bg-white rounded-3xl p-5 border border-[#EAE0D5] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#1F1215]">
                    {selectedMovie.title}
                  </h3>
                  <p className="text-xs text-[#6B5A5E]">
                    {selectedMovie.language} · {selectedMovie.duration} · {selectedMovie.genre}
                  </p>
                  <p className="text-xs text-[#4F3E42] mt-1.5 max-w-xl">{selectedMovie.synopsis}</p>
                </div>
                <div className="flex gap-1.5">
                  {selectedMovie.formats.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFormat(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        selectedFormat === f
                          ? 'bg-[#3B0A18] text-white border-[#3B0A18]'
                          : 'bg-[#FAF6F0] text-[#3B0A18] border-[#E0D4C6]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date Picker */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#5C494E] inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#6B1228]" />
                  Select Date
                </p>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {showDates.map((d) => (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.iso);
                        setSelectedSeats([]);
                      }}
                      className={`shrink-0 px-3.5 py-2 rounded-xl border text-center cursor-pointer transition ${
                        selectedDate === d.iso
                          ? 'bg-[#0E7C47] text-white border-[#0E7C47]'
                          : 'bg-[#FAF6F0] text-[#1F1215] border-[#EAE0D5]'
                      }`}
                    >
                      <p className="text-[10px] font-semibold uppercase">{d.day}</p>
                      <p className="text-xs font-bold whitespace-nowrap">{d.dateNum}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cinema Hall Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#5C494E] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#6B1228]" />
                  Choose Purnia Cinema
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {PURNIA_CINEMAS.map((c) => {
                    const active = selectedCinema.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCinema(c)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                          active
                            ? 'border-[#3B0A18] bg-[#3B0A18]/6'
                            : 'border-[#EAE0D5] hover:bg-[#FAF6F0]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#1F1215]">{c.name}</p>
                        <p className="text-[11px] text-[#7A656B]">{c.locality}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Showtime Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#5C494E] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#6B1228]" />
                  Showtime
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedCinema.showtimes.map((time) => (
                    <button
                      key={time}
                      type="button"
                      onClick={() => {
                        setSelectedTime(time);
                        setSelectedSeats([]);
                      }}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer tabular-nums ${
                        selectedTime === time
                          ? 'bg-[#3B0A18] text-[#F4D078] border-[#3B0A18]'
                          : 'bg-white text-[#0E7C47] border-[#0E7C47]/40 hover:bg-[#0E7C47]/6'
                      }`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Seat Map */}
            <div className="bg-white rounded-3xl p-5 border border-[#EAE0D5] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-[#1F1215]">Select Seats</h3>
                <div className="flex items-center gap-3 text-[11px] text-[#6B5A5E]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-[#FAF6F0] border border-[#0E7C47]" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-[#0E7C47]" />
                    Selected
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded bg-[#DED5CB]" />
                    Sold
                  </span>
                </div>
              </div>

              <div className="space-y-3 overflow-x-auto pb-1">
                {SEAT_ROWS.map((r) => {
                  const rowPrice = getSeatPrice(selectedMovie.basePrice, r.tier);
                  return (
                    <div key={r.row} className="flex items-center gap-3 min-w-[320px]">
                      <div className="w-20 shrink-0 text-right">
                        <p className="text-[11px] font-bold text-[#3B0A18]">
                          Row {r.row}
                        </p>
                        <p className="text-[10px] text-[#7A656B] tabular-nums">
                          {r.tier} · ₹{rowPrice}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-1 justify-center">
                        {Array.from({ length: r.seats }).map((_, i) => {
                          const seatId = `${r.row}${i + 1}`;
                          const taken = isSeatTaken(seatId);
                          const chosen = selectedSeats.includes(seatId);
                          return (
                            <button
                              key={seatId}
                              type="button"
                              disabled={taken}
                              onClick={() => toggleSeat(seatId)}
                              className={`w-8 h-8 rounded-lg text-[10px] font-bold transition tabular-nums ${
                                taken
                                  ? 'bg-[#DED5CB] text-[#8E8177] cursor-not-allowed'
                                  : chosen
                                  ? 'bg-[#0E7C47] text-white shadow-sm cursor-pointer'
                                  : 'bg-[#FAF6F0] border border-[#0E7C47]/50 text-[#0E7C47] hover:bg-[#0E7C47]/15 cursor-pointer'
                              }`}
                            >
                              {i + 1}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <div className="h-2 w-4/5 mx-auto rounded-t-full bg-gradient-to-r from-[#3B0A18]/20 via-[#D9A441] to-[#3B0A18]/20" />
                <p className="text-center text-[10px] uppercase tracking-widest text-[#7A656B] mt-1 font-semibold">
                  Screen This Way
                </p>
              </div>
            </div>
          </div>

          {/* Right: Booking Summary & Payment */}
          <form
            onSubmit={handleConfirmBooking}
            className="lg:col-span-5 bg-white rounded-3xl p-5 border border-[#EAE0D5] space-y-4 h-fit lg:sticky lg:top-24"
          >
            <h3 className="font-display text-lg font-bold text-[#1F1215]">Booking Summary</h3>

            <div className="bg-[#FAF6F0] rounded-2xl p-3.5 flex gap-3 items-center">
              <img
                src={selectedMovie.posterUrl}
                alt={selectedMovie.title}
                className="w-14 h-20 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#1F1215] truncate">{selectedMovie.title}</p>
                <p className="text-xs text-[#6B5A5E] truncate">{selectedCinema.name}</p>
                <p className="text-xs font-semibold text-[#3B0A18]">
                  {selectedDate} · {selectedTime} · {selectedFormat}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-sm tabular-nums border-b border-[#F1E9DD] pb-3">
              <div className="flex justify-between text-[#5C494E]">
                <span>Selected Seats ({selectedSeats.length})</span>
                <span className="font-bold text-[#1F1215]">
                  {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None'}
                </span>
              </div>
              <div className="flex justify-between text-[#5C494E]">
                <span>Tickets Subtotal</span>
                <span>₹{ticketSubtotal}</span>
              </div>
              <div className="flex justify-between text-[#5C494E]">
                <span>Convenience Fee</span>
                <span>₹{convenienceFee}</span>
              </div>
              <div className="flex justify-between font-bold text-base text-[#1F1215] pt-2 border-t border-[#EAE0D5]">
                <span>Total Payable</span>
                <span>₹{totalAmount}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-xs bg-[#FDFBF8]"
              />
              <input
                type="tel"
                required
                placeholder="10-digit Mobile"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E0D4C6] text-xs bg-[#FDFBF8]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#5C494E]">Payment Method</p>
              {[
                {
                  id: 'UPI' as PaymentMethod,
                  title: 'UPI (PhonePe / GPay / Paytm)',
                  sub: payConfig?.upiVpa || 'apnabasket.purnia@upi',
                  icon: Smartphone,
                },
                {
                  id: 'RAZORPAY' as PaymentMethod,
                  title: 'Razorpay (Cards / NetBanking)',
                  sub: payConfig?.razorpayConfigured
                    ? 'Instant verified payment'
                    : 'Set RAZORPAY keys to enable',
                  icon: CreditCard,
                },
                {
                  id: 'COD' as PaymentMethod,
                  title: 'Pay at Cinema Counter',
                  sub: 'Hold seats & pay 20 mins before show',
                  icon: Wallet,
                },
              ].map(({ id, title, sub, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`w-full text-left p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                    paymentMethod === id
                      ? 'border-[#0E7C47] bg-[#0E7C47]/6'
                      : 'border-[#EAE0D5] hover:bg-[#FAF6F0]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      paymentMethod === id ? 'text-[#0E7C47]' : 'text-[#6B5A5E]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1F1215]">{title}</p>
                    <p className="text-[10px] text-[#7A656B] truncate">{sub}</p>
                  </div>
                </button>
              ))}

              {paymentMethod === 'UPI' && totalAmount > 0 && (
                <div className="pt-1.5 space-y-2">
                  <a
                    href={upiDeepLink}
                    className="w-full h-9 rounded-xl bg-[#3B0A18] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Open UPI App (₹{totalAmount})
                  </a>
                  <input
                    type="text"
                    placeholder="Enter 12-digit UPI UTR / Ref ID"
                    value={upiRef}
                    onChange={(e) => setUpiRef(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[#E0D4C6] text-xs bg-[#FDFBF8]"
                  />
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-[#871C36]/10 text-[#6B1228] px-3.5 py-2.5 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={bookingBusy}
              className="w-full h-12 rounded-2xl bg-[#0E7C47] hover:bg-[#095B33] disabled:opacity-60 text-white font-bold text-sm shadow-lg cursor-pointer"
            >
              {bookingBusy
                ? 'Confirming Tickets...'
                : !isSignedIn
                ? 'Sign In & Book Tickets'
                : totalAmount > 0
                ? `Confirm Booking · ₹${totalAmount}`
                : 'Select Seats to Continue'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
};

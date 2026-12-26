import type { Locale } from '@/lib/translations';

// Text for the student booking page and its confirmation window.
// Kept separate from translations.ts so the feature stays self-contained.

const en = {
  nav: {
    notifications: 'Notifications', bookings: 'My bookings', checks: 'Work checks', refer: 'Refer a friend',
    materials: 'Materials', messages: 'Messages', account: 'Account', switchAccount: 'Switch account',
  },
  studentsOnly: 'This page is for students.',
  title: 'Book a class',
  bookingFor: (name: string) => `Booking for ${name}`,
  bookingOwn: 'Booking under your own account',
  loading: 'Loading…',
  noTutors: 'No tutors have joined yet.',

  offerTitle: (p: number) => `Your first class is ${p}% off, no code needed`,
  offerBody: 'IB, SAT and university applications, any class length. Applied automatically when you book one class.',

  subjectHeading: 'What do you need help with?',
  subject: 'Subject',
  subjectPlaceholder: 'Choose a subject',
  level: 'Level',
  anyLevel: 'Any level',
  country: 'Country',
  anyCountry: 'Any country',
  perHour: 'per hour',
  firstClassPrice: 'for your first class',

  tutorHeading: 'Choose a tutor',
  tutorsForSubject: (n: number) => (n === 1 ? '1 tutor teaches this' : `${n} tutors teach this`),
  next: (when: string) => `Next: ${when}`,
  noOpenTimes: 'No open times yet',
  requestTime: 'Request a time',
  message: 'Message',
  showAll: (n: number) => `Show all ${n} tutors`,
  showFewer: 'Show fewer tutors',

  timeHeading: 'Choose a time',
  with: (name: string) => `with ${name}`,
  pickTutorFirst: 'Choose a tutor to see open times.',
  whichSubject: (name: string) => `Which subject with ${name}?`,
  length: 'Length',
  day: 'Day',
  startTime: 'Start time',
  otherTime: "Don't see a time that works? Request one",
  several: 'Book several at once',
  severalStop: 'Back to one class',
  severalHint: 'Tap every time you want. You can switch tutor or subject and keep adding, then pay once.',
  severalNoOffer: (p: number) => `The −${p}% first-class discount only works when you book one class.`,
  remove: 'Remove',
  classes: (n: number) => (n === 1 ? '1 class' : `${n} classes`),
  minClasses: (n: number) => `Choose at least ${n} classes.`,
  bookAndPay: 'Book and pay',
  booking: 'Booking…',

  confirmHeading: 'Book this class?',
  tutor: 'Tutor',
  date: 'Date',
  time: 'Time',
  price: 'Price',
  priceBeforeCode: 'Price before code',
  offerApplied: (p: number) => `−${p}% off your first class, applied automatically.`,
  codeReplacesOffer: (p: number) =>
    `A code replaces your automatic −${p}% first-class discount. Clear it to use the −${p}% instead.`,
  code: 'Discount code (optional)',
  referralFilled: 'Referral code filled in: 50 zł off your first class.',
  cancel: 'Cancel',
  confirm: 'Book class',

  bookedHeading: 'Booking confirmed',
  payWithin: 'Please transfer the payment within 48 hours using the details below.',
  offerDone: 'Your first-class discount has been applied.',
  codeDone: (code: string) => `Discount code ${code} applied!`,
  reference: 'Reference',
  amount: 'Amount',
  accountHolder: 'Account holder',
  bank: 'Bank',
  parentPays: 'Your class is booked. Your parent will handle the payment.',
  done: 'Done',

  signInFirst: 'You need to be signed in to book.',
  timeTaken: 'That time was just taken. Please pick another.',
  bundleTaken: 'One of those times was just taken. Please check your selection.',
  offline: "Couldn't reach the server. Check your connection and try again.",
  codeErrors: {
    not_found: "That discount code isn't valid, so you were booked at full price.",
    already_redeemed: 'That discount code has already been used, so you were booked at full price.',
    wrong_type: "That code doesn't work for this kind of booking, so you were booked at full price.",
    wrong_duration: "That code doesn't work for this class length, so you were booked at full price.",
    expired: 'That discount code has expired, so you were booked at full price.',
    own_code: "You can't use your own referral code, so you were booked at full price.",
    not_new_student: 'That code is for new students only, so you were booked at full price.',
    wrong_subject: "That code doesn't work for this subject, so you were booked at full price.",
  } as Record<string, string>,
  codeErrorOther: "The discount code couldn't be applied.",

  referTitle: 'Refer a friend: you both get 50 zł',
  referBody: 'Share your code after your class.',
};

const pl: typeof en = {
  nav: {
    notifications: 'Powiadomienia', bookings: 'Moje zajęcia', checks: 'Sprawdzanie prac', refer: 'Poleć znajomego',
    materials: 'Materiały', messages: 'Wiadomości', account: 'Konto', switchAccount: 'Zmień konto',
  },
  studentsOnly: 'Ta strona jest dla uczniów.',
  title: 'Zarezerwuj zajęcia',
  bookingFor: (name) => `Rezerwujesz dla: ${name}`,
  bookingOwn: 'Rezerwujesz na własne konto',
  loading: 'Ładowanie…',
  noTutors: 'Nie ma jeszcze korepetytorów.',

  offerTitle: (p) => `Pierwsze zajęcia −${p}%, bez kodu`,
  offerBody: 'IB, SAT i aplikacje na studia, zajęcia dowolnej długości. Rabat naliczy się sam, gdy rezerwujesz jedne zajęcia.',

  subjectHeading: 'W czym możemy pomóc?',
  subject: 'Przedmiot',
  subjectPlaceholder: 'Wybierz przedmiot',
  level: 'Poziom',
  anyLevel: 'Dowolny poziom',
  country: 'Kraj',
  anyCountry: 'Dowolny kraj',
  perHour: 'za godzinę',
  firstClassPrice: 'za pierwsze zajęcia',

  tutorHeading: 'Wybierz korepetytora',
  tutorsForSubject: (n) => `Korepetytorzy tego przedmiotu: ${n}`,
  next: (when) => `Najbliższy termin: ${when}`,
  noOpenTimes: 'Brak wolnych terminów',
  requestTime: 'Poproś o termin',
  message: 'Napisz',
  showAll: (n) => `Pokaż wszystkich (${n})`,
  showFewer: 'Pokaż mniej',

  timeHeading: 'Wybierz termin',
  with: (name) => `Korepetytor: ${name}`,
  pickTutorFirst: 'Wybierz korepetytora, aby zobaczyć wolne terminy.',
  whichSubject: (name) => `Jaki przedmiot? (${name})`,
  length: 'Długość',
  day: 'Dzień',
  startTime: 'Godzina',
  otherTime: 'Żaden termin nie pasuje? Poproś o inny',
  several: 'Zarezerwuj kilka naraz',
  severalStop: 'Wróć do jednych zajęć',
  severalHint: 'Zaznacz wszystkie terminy, które Ci pasują. Możesz zmienić korepetytora lub przedmiot i dodawać dalej, a potem zapłacić raz.',
  severalNoOffer: (p) => `Rabat −${p}% na pierwsze zajęcia działa tylko przy rezerwacji jednych zajęć.`,
  remove: 'Usuń',
  classes: (n) => `Liczba zajęć: ${n}`,
  minClasses: (n) => `Wybierz co najmniej ${n} terminy.`,
  bookAndPay: 'Rezerwuję i płacę',
  booking: 'Rezerwuję…',

  confirmHeading: 'Zarezerwować te zajęcia?',
  tutor: 'Korepetytor',
  date: 'Data',
  time: 'Godzina',
  price: 'Cena',
  priceBeforeCode: 'Cena przed kodem',
  offerApplied: (p) => `−${p}% na pierwsze zajęcia, naliczone automatycznie.`,
  codeReplacesOffer: (p) =>
    `Kod zastępuje automatyczny rabat −${p}% na pierwsze zajęcia. Usuń go, aby skorzystać z −${p}%.`,
  code: 'Kod rabatowy (opcjonalnie)',
  referralFilled: 'Kod polecający uzupełniony: 50 zł zniżki na pierwsze zajęcia.',
  cancel: 'Anuluj',
  confirm: 'Rezerwuję',

  bookedHeading: 'Zajęcia zarezerwowane',
  payWithin: 'Prosimy o przelew w ciągu 48 godzin na poniższe dane.',
  offerDone: 'Rabat na pierwsze zajęcia został naliczony.',
  codeDone: (code) => `Kod rabatowy ${code} został użyty!`,
  reference: 'Tytuł przelewu',
  amount: 'Kwota',
  accountHolder: 'Odbiorca',
  bank: 'Bank',
  parentPays: 'Zajęcia są zarezerwowane. Płatnością zajmie się Twój rodzic.',
  done: 'Gotowe',

  signInFirst: 'Zaloguj się, aby zarezerwować zajęcia.',
  timeTaken: 'Ten termin właśnie zajęto. Wybierz inny.',
  bundleTaken: 'Jeden z terminów właśnie zajęto. Sprawdź swój wybór.',
  offline: 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.',
  codeErrors: {
    not_found: 'Ten kod jest nieprawidłowy, więc naliczyliśmy pełną cenę.',
    already_redeemed: 'Ten kod został już użyty, więc naliczyliśmy pełną cenę.',
    wrong_type: 'Ten kod nie działa przy takiej rezerwacji, więc naliczyliśmy pełną cenę.',
    wrong_duration: 'Ten kod nie działa dla tej długości zajęć, więc naliczyliśmy pełną cenę.',
    expired: 'Ten kod wygasł, więc naliczyliśmy pełną cenę.',
    own_code: 'Nie można użyć własnego kodu polecającego, więc naliczyliśmy pełną cenę.',
    not_new_student: 'Ten kod jest tylko dla nowych uczniów, więc naliczyliśmy pełną cenę.',
    wrong_subject: 'Ten kod nie działa dla tego przedmiotu, więc naliczyliśmy pełną cenę.',
  },
  codeErrorOther: 'Nie udało się użyć kodu rabatowego.',

  referTitle: 'Poleć znajomego: oboje dostajecie 50 zł',
  referBody: 'Podziel się kodem po swoich zajęciach.',
};

export type BookingCopy = typeof en;
export const bookingCopy: Record<Locale, BookingCopy> = { en, pl };

export function formatLength(minutes: number, locale: Locale): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = String(minutes / 60);
  return `${locale === 'pl' ? hours.replace('.', ',') : hours}h`;
}

// "Mon 11.01" / "pon. 11.01"
export function formatDay(date: string, locale: Locale): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).toLocaleDateString(locale === 'pl' ? 'pl-PL' : 'en-GB', { weekday: 'short' });
  return `${weekday} ${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
}

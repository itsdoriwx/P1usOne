const img = (h) => `/img/${h}.jpg`

export const IMG = {
  welcome: img('bcfcd688'),
  live: img('1271a09b'),
  art: img('bfa768e3'),
  standup: img('6b313760'),
  outdoors: img('5666a381'),
  group: img('750dccf5'),
  signin: img('8230b3a8'),
  profileCover: img('1ca4615d'),
  plansEmpty: img('5666a381'),
  photos: ['/img/ava-duck.jpg', '/img/ava-cowgirl.jpg', '/img/ava-lilac.jpg'],
  coverParty: '/img/cover-party.jpg',
}

export const WHEN = [
  { id: 'today', badge: 'Today', title: 'Today', sub: 'Tue, 24 Nov' },
  { id: 'week', badge: 'Week', title: 'This week', sub: '24 – 29 Nov' },
  { id: 'next', badge: 'Next', title: 'Next week', sub: '30 Nov – 6 Dec' },
  { id: 'anytime', badge: 'Any', title: 'Anytime', sub: 'I’m flexible' },
]

// Pictures live in public/img. masterclass.jpg and food.jpg are optional: until they exist, the gradient is shown.
export const WHAT = [
  { id: 'live', title: 'Live music', img: IMG.live },
  { id: 'art', title: 'Art', img: IMG.art },
  { id: 'standup', title: 'Stand-up', img: IMG.standup },
  { id: 'outdoors', title: 'Outdoors', img: IMG.outdoors },
  { id: 'masterclass', title: 'Masterclasses', img: '/img/masterclass.jpg', bg: 'linear-gradient(135deg, #c9b7d7, #74559b)' },
  { id: 'food', title: 'Food & drinks', img: '/img/food.jpg', bg: 'linear-gradient(135deg, #f2efea, #d8c9ad)' },
]

export const CITIES = {
  waw: { id: 'waw', name: 'Warsaw', country: 'Poland', cur: 'zł', langs: ['pl'], center: [52.236, 21.02], bg: img('bcfcd688'), cover: img('1ca4615d') },
  bcn: { id: 'bcn', name: 'Barcelona', country: 'Spain', cur: '€', langs: ['es', 'ca'], center: [41.392, 2.165], bg: img('05ff882a'), cover: img('b835ac21') },
}
// Club prices follow the website price list in US dollars; each city converts it at its own rate.
// Change a rate here and every price, per-month figure and discount label updates itself.
export const PLAN_USD = { m1: 12.59, m3: 30.98, m6: 50.38 }
export const USD_RATE = { waw: 4.09, bcn: 0.913 } // zł / € per $1 (29 Nov 2026); € rate checked against Google/Morningstar (~0.913)
const r2 = (x) => Math.round(x * 100) / 100
Object.values(CITIES).forEach((c) => {
  c.prices = Object.fromEntries(Object.entries(PLAN_USD).map(([k, v]) => [k, r2(v * USD_RATE[c.id])]))
  c.plus = `${c.prices.m1.toFixed(2).replace('.', ',')} ${c.cur}`
})
export const SOON = [['Lisbon', 'Portugal'], ['Berlin', 'Germany'], ['Prague', 'Czechia']]

export const EVENTS = [
  {
    id: 'indie', cat: 'live', catLabel: 'Live music', title: 'Indie Night in Praga',
    day: 'Fri, 27 Nov', time: '20:00', venue: 'Magazyn Praski', address: 'ul. Stalowa 21, Praga-Północ', area: 'Praga-Północ',
    city: 'waw', cur: 'zł', price: 60, img: img('e217e891'), ll: [52.2585, 21.0372],
    about: 'Three local indie bands in an old warehouse on the right bank. Doors at 19:30, first set at 20:00.',
  },
  {
    id: 'jazz', cat: 'live', catLabel: 'Live music', title: 'Jazz in the Cellar',
    day: 'Sat, 28 Nov', time: '21:00', venue: 'Piwnica pod Harendą', address: 'Krakowskie Przedmieście 4/6', area: 'Śródmieście',
    city: 'waw', cur: 'zł', price: 50, img: img('666c56a6'), ll: [52.2398, 21.0158],
    about: 'A late jam session in a brick cellar. Small room, great sound, bar open till 2.',
  },
  {
    id: 'print', cat: 'art', catLabel: 'Art', title: 'Print Fair Koszykowa',
    day: 'Sat, 28 Nov', time: '12:00', venue: 'Hala Koszyki', address: 'ul. Koszykowa 63, Śródmieście', area: 'Śródmieście',
    city: 'waw', cur: 'zł', price: 0, img: img('84ddf4c8'), ll: [52.2223, 21.0125],
    about: 'Risograph, zines and posters from 40 Warsaw studios. Free entry, workshops every hour.',
  },
  {
    id: 'standup', cat: 'standup', catLabel: 'Stand-up', title: 'Open Mic Night',
    day: 'Thu, 26 Nov', time: '19:30', venue: 'Klub Komediowy', address: 'ul. Nowogrodzka 20', area: 'Śródmieście',
    city: 'waw', cur: 'zł', price: 30, img: img('70ec35c1'), ll: [52.2285, 21.0163],
    about: 'New comedians test fresh material in English. Two-drink minimum, lots of laughs.',
  },
  {
    id: 'river', cat: 'outdoors', catLabel: 'Outdoors', title: 'Vistula Night Walk',
    day: 'Sun, 29 Nov', time: '17:00', venue: 'Bulwary Wiślane', address: 'Bulwar Flotylli Wiślanej', area: 'Powiśle',
    city: 'waw', cur: 'zł', price: 0, img: img('f8bbd17c'), ll: [52.2425, 21.0297],
    about: 'An easy 5 km walk along the river with a guide and hot tea at the end.',
  },
  {
    id: 'gallery', cat: 'art', catLabel: 'Art', title: 'Late Night at the Gallery',
    day: 'Fri, 27 Nov', time: '18:00', venue: 'Zachęta', address: 'pl. Stanisława Małachowskiego 3', area: 'Śródmieście',
    city: 'waw', cur: 'zł', price: 25, img: img('f9463440'), ll: [52.2391, 21.0108],
    about: 'The gallery stays open late with a DJ, short talks and drinks in the foyer.',
  },
  {
    id: 'waw-master', cat: 'masterclass', catLabel: 'Masterclass', title: 'Street Photography Masterclass',
    day: 'Sat, 28 Nov', time: '16:00', venue: 'Kreatywna Studio', address: 'ul. Mokotowska 10, Śródmieście', area: 'Śródmieście',
    city: 'waw', cur: 'zł', price: 80, img: img('bfa768e3'), ll: [52.2196, 21.0170],
    about: 'Three hours with a working photographer: light, framing and a walk through the old town. Bring any camera.',
  },
  {
    id: 'waw-food', cat: 'food', catLabel: 'Food & drinks', title: 'Street Food Night',
    day: 'Fri, 27 Nov', time: '18:30', venue: 'Praga Food Yard', address: 'ul. Ząbkowska 27, Praga-Północ', area: 'Praga-Północ',
    city: 'waw', cur: 'zł', price: 0, img: img('70ec35c1'), ll: [52.2516, 21.0356],
    about: 'Ten food trucks, one long table and a bar with local craft beer. Entry is free, food is paid per dish.',
  },
  {
    id: 'bcn-razz', city: 'bcn', cur: '€', cat: 'live', catLabel: 'Live music', title: 'Indie Night at Razzmatazz',
    day: 'Fri, 27 Nov', time: '21:00', venue: 'Razzmatazz', address: 'C/ dels Almogàvers 122', area: 'Poblenou',
    price: 15, img: img('b835ac21'), ll: [41.3977, 2.1912],
    about: 'Two local bands and a DJ set in a former factory in Poblenou. Doors at 20:30.',
  },
  {
    id: 'bcn-jazz', city: 'bcn', cur: '€', cat: 'live', catLabel: 'Live music', title: 'Jam Session at Jamboree',
    day: 'Sat, 28 Nov', time: '22:00', venue: 'Jamboree', address: 'Plaça Reial 17', area: 'Barri Gòtic',
    price: 12, img: img('1271a09b'), ll: [41.3800, 2.1754],
    about: 'A late jazz jam in a vaulted cellar under Plaça Reial. Small room, great sound.',
  },
  {
    id: 'bcn-macba', city: 'bcn', cur: '€', cat: 'art', catLabel: 'Art', title: 'Late Night at MACBA',
    day: 'Fri, 27 Nov', time: '19:00', venue: 'MACBA', address: 'Plaça dels Àngels 1', area: 'El Raval',
    price: 8, img: img('bfa768e3'), ll: [41.3833, 2.1668],
    about: 'The museum stays open late with short talks, a DJ and skaters outside.',
  },
  {
    id: 'bcn-zine', city: 'bcn', cur: '€', cat: 'art', catLabel: 'Art', title: 'Zine Market Fabra i Coats',
    day: 'Sat, 28 Nov', time: '12:00', venue: 'Fabra i Coats', address: 'C/ de Sant Adrià 20', area: 'Sant Andreu',
    price: 0, img: img('84ddf4c8'), ll: [41.4325, 2.1910],
    about: 'Zines, prints and posters from 50 local studios in an old textile factory. Free entry.',
  },
  {
    id: 'bcn-comedy', city: 'bcn', cur: '€', cat: 'standup', catLabel: 'Stand-up', title: 'English Comedy Night',
    day: 'Thu, 26 Nov', time: '20:30', venue: 'Comedy Club Gràcia', address: 'C/ de Verdi 12', area: 'Gràcia',
    price: 10, img: img('01313be3'), ll: [41.4030, 2.1570],
    about: 'Comedians from all over Europe try new material in English. Lots of laughs.',
  },
  {
    id: 'bcn-bunkers', city: 'bcn', cur: '€', cat: 'outdoors', catLabel: 'Outdoors', title: 'Sunset at the Bunkers',
    day: 'Sun, 29 Nov', time: '17:00', venue: 'Bunkers del Carmel', address: 'C/ de Marià Labèrnia', area: 'El Carmel',
    price: 0, img: img('5666a381'), ll: [41.4192, 2.1617],
    about: 'An easy walk up to the best view of the city. Bring a jacket, we bring snacks.',
  },
  {
    id: 'bcn-master', city: 'bcn', cur: '€', cat: 'masterclass', catLabel: 'Masterclass', title: 'Paella Cooking Masterclass',
    day: 'Sat, 28 Nov', time: '18:00', venue: 'Escola de Cuina', address: 'C/ de Viladomat 33, Eixample', area: 'Eixample',
    price: 45, img: img('05ff882a'), ll: [41.3880, 2.1550],
    about: 'Two hours at the stove with a local chef. You cook, you eat, you leave with the recipe.',
  },
  {
    id: 'bcn-food', city: 'bcn', cur: '€', cat: 'food', catLabel: 'Food & drinks', title: 'Sant Antoni Food Night',
    day: 'Fri, 27 Nov', time: '19:30', venue: 'Mercat de Sant Antoni', address: 'C/ Comte Borrell 1, Sant Antoni', area: 'Sant Antoni',
    price: 0, img: img('6b313760'), ll: [41.3775, 2.1632],
    about: 'Market stalls stay open late with tapas, vermouth and a DJ by the fish counter. Entry is free.',
  },
]

// Ratings are on a 5-star scale (4.1–5.0), generated per event so they stay stable between renders.
// Every paid event is a P1usOne offer; `was` is the regular price shown struck through.
EVENTS.forEach((e, i) => {
  e.rating = Math.round((4.1 + ((i * 37) % 10) / 10) * 10) / 10
  e.reviews = 12 + ((i * 23) % 90)
  e.offer = e.price > 0
  e.was = Math.round(e.price * 1.25)
  e.coins = Math.round(e.price * 0.5) // Plus members only: coins earned per ticket
})

export const GROUP = [
  { name: 'Marta', langs: ['en', 'pl'], g: 'w', age: 22, bio: 'Indie and film photography', img: img('f68507c6') },
  { name: 'Kuba', langs: ['pl', 'en', 'uk'], g: 'm', age: 24, bio: 'Stand-up, jazz, city walks', img: img('1809ed2c') },
  { name: 'Lena', langs: ['en', 'es'], g: 'w', age: 21, bio: 'First time going solo', img: img('1cc97d85') },
  { name: 'Tomek', langs: ['pl', 'en'], g: 'm', age: 25, bio: 'Synths and late trams', img: img('2581adc4') },
  { name: 'Mai', langs: ['en', 'uk'], g: 'w', age: 23, bio: 'Art student, new in town', img: img('89217cba') },
  { name: 'Bartek', langs: ['pl'], g: 'm', age: 23, bio: 'Climbing and vinyl', img: null },
]

export const GO_WITH = [['anyone', 'Anyone', 'Mixed group'], ['women', 'Women only', 'Only women in the group'], ['men', 'Men only', 'Only men in the group']]
export const groupFor = (w) => GROUP.filter((g) => w === 'women' ? g.g === 'w' : w === 'men' ? g.g === 'm' : g.name !== 'Bartek')

export const MEET = [
  { id: 'entrance', title: 'Main entrance', sub: '30 min before' },
  { id: 'metro', title: 'Metro exit', sub: '45 min before' },
  { id: 'cafe', title: 'Café next door', sub: '1 h before' },
]

export const AGE_PREF = ['18–21', '22–25', '26–30', '30+', 'No preference']
export const GENDERS = ['Woman', 'Man', 'Prefer not to say']
export const VIBE = ['Music & gigs', 'Art & photography', 'Outdoors & sport', 'Food & drinks']
export const CHARACTER = ['The social one', 'The calm one']

// Common languages people chat in. A city's own languages are shown first.
export const LANGS = [['en', 'English'], ['pl', 'Polish'], ['es', 'Spanish'], ['ca', 'Catalan'], ['uk', 'Ukrainian'], ['de', 'German'], ['fr', 'French'], ['it', 'Italian'], ['pt', 'Portuguese']]

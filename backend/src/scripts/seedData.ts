// Генерація тестових даних. Чиста функція без доступу до бази, а генератор псевдовипадкових чисел
// має фіксоване зерно, тому набір даних щоразу однаковий (відтворюваний).

export const COUNTS = { users: 300, authors: 400, works: 800, ratings: 4000, reviews: 900 };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedData {
  users: { email: string; username: string; role: 'reader' | 'editor' | 'admin' }[];
  authors: { name: string; bio: string; birthYear: number }[];
  genres: string[];
  works: { kind: 'book' | 'film'; title: string; description: string; year: number; daysAgo: number }[];
  workGenres: [number, number][]; // [id твору, id жанру]
  workAuthors: [number, number][]; // [id твору, id автора]
  ratings: { userId: number; workId: number; score: number }[];
  reviews: { userId: number; workId: number; body: string; hasSpoilers: boolean; daysAgo: number }[];
}

const GENRES = [
  'Фантастика',
  'Фентезі',
  'Детектив',
  'Драма',
  'Комедія',
  'Трилер',
  'Історичний',
  'Пригоди',
  'Романтика',
  'Жахи',
  'Документальний',
  'Біографія',
];

const FIRST = [
  'Олександр',
  'Андрій',
  'Тарас',
  'Максим',
  'Богдан',
  'Ігор',
  'Юрій',
  'Олег',
  'Марія',
  'Олена',
  'Ірина',
  'Наталія',
  'Софія',
  'Оксана',
  'Катерина',
  'Ліна',
];
const LAST = [
  'Коваленко',
  'Бондаренко',
  'Ткаченко',
  'Мельник',
  'Кравчук',
  'Савчук',
  'Лисенко',
  'Мороз',
  'Гончар',
  'Руденко',
  'Бойко',
  'Петренко',
  'Марченко',
  'Левченко',
  'Павленко',
  'Яременко',
];

// Назви: прикметник у потрібному роді + іменник
const TITLE_PARTS = [
  {
    adj: ['Тихий', 'Останній', 'Забутий', 'Холодний', 'Гірський', 'Нічний', 'Далекий'],
    noun: ['вечір', 'острів', 'ліс', 'маяк', 'потяг', 'сад', 'міст', 'дощ'],
  },
  {
    adj: ['Тиха', 'Остання', 'Забута', 'Холодна', 'Гірська', 'Нічна', 'Далека'],
    noun: ['ріка', 'осінь', 'дорога', 'вежа', 'земля', 'межа', 'зима'],
  },
  {
    adj: ['Тихе', 'Останнє', 'Забуте', 'Холодне', 'Гірське', 'Нічне', 'Далеке'],
    noun: ['місто', 'озеро', 'море', 'слово', 'світло', 'село'],
  },
];

const OPENERS = [
  'Сильна історія з несподіваним фіналом.',
  'Тривалий час не міг відірватися.',
  'Очікував більшого, але загалом непогано.',
  'Дуже атмосферний твір.',
  'Хороший сюжет, місцями затягнутий.',
  'Персонажі вийшли живими та переконливими.',
];
const MIDDLES = [
  'Особливо вдалими вийшли діалоги.',
  'Темп розповіді рівний і не втомлює.',
  'Кінцівка змусила замислитися.',
  'Є кілька сильних сцен, які запам’ятовуються.',
  'Мова й стиль викликають повагу.',
];
const SPOILERS = [
  'Головний герой у фіналі втрачає все, і саме це робить історію цілісною.',
  'Несподівано виявляється, що оповідач увесь час був частиною подій.',
  'Фінальний поворот з наставником повністю змінює сенс першої половини.',
];

export function generateSeed(): SeedData {
  const rand = mulberry32(2026);
  const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const pick = <T>(arr: T[]): T => arr[int(0, arr.length - 1)];

  // Користувачі: адміністратор, редактор, читач і решта читачів
  const users: SeedData['users'] = [
    { email: 'admin@example.com', username: 'admin', role: 'admin' },
    { email: 'editor@example.com', username: 'editor', role: 'editor' },
    { email: 'reader@example.com', username: 'reader', role: 'reader' },
  ];
  for (let i = 1; users.length < COUNTS.users; i++) {
    const n = String(i).padStart(3, '0');
    users.push({ email: `user${n}@example.com`, username: `user${n}`, role: 'reader' });
  }

  const authors: SeedData['authors'] = [];
  for (let i = 0; i < COUNTS.authors; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    authors.push({
      name,
      bio: `${name} – автор і сценарист, відомий творами для широкої аудиторії.`,
      birthYear: int(1920, 1995),
    });
  }

  const works: SeedData['works'] = [];
  for (let i = 0; i < COUNTS.works; i++) {
    const kind = rand() < 0.5 ? 'book' : 'film';
    const part = pick(TITLE_PARTS);
    const title = `${pick(part.adj)} ${pick(part.noun)}`;
    const description =
      kind === 'book'
        ? `Роман, що розповідає історію про вибір, втрату та пошук себе. Назва: «${title}».`
        : `Фільм про людей, які опиняються на межі важких рішень. Назва: «${title}».`;
    works.push({ kind, title, description, year: int(1950, 2025), daysAgo: int(0, 900) });
  }

  const workGenres: SeedData['workGenres'] = [];
  const workAuthors: SeedData['workAuthors'] = [];
  for (let w = 1; w <= COUNTS.works; w++) {
    const gs = new Set<number>();
    const gCount = int(1, 3);
    while (gs.size < gCount) gs.add(int(1, GENRES.length));
    gs.forEach((g) => workGenres.push([w, g]));
    const as = new Set<number>();
    const aCount = int(1, 2);
    while (as.size < aCount) as.add(int(1, COUNTS.authors));
    as.forEach((a) => workAuthors.push([w, a]));
  }

  // Оцінки: пара (користувач, твір) унікальна; популярність творів нерівномірна
  const ratings: SeedData['ratings'] = [];
  const seen = new Set<string>();
  while (ratings.length < COUNTS.ratings) {
    const userId = int(1, COUNTS.users);
    const workId = 1 + Math.floor(rand() ** 2 * COUNTS.works);
    const key = `${userId}-${workId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const score = Math.min(10, Math.max(1, Math.round(6.5 + (rand() + rand() + rand() - 1.5) * 3)));
    ratings.push({ userId, workId, score });
  }

  const reviews: SeedData['reviews'] = [];
  for (let i = 0; i < COUNTS.reviews; i++) {
    const hasSpoilers = rand() < 0.2;
    const body = [pick(OPENERS), pick(MIDDLES), hasSpoilers ? pick(SPOILERS) : ''].filter(Boolean).join(' ');
    reviews.push({
      userId: int(1, COUNTS.users),
      workId: int(1, COUNTS.works),
      body,
      hasSpoilers,
      daysAgo: int(0, 600),
    });
  }

  return { users, authors, genres: GENRES, works, workGenres, workAuthors, ratings, reviews };
}

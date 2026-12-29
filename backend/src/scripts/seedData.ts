// Генерація початкових даних. Чиста функція без доступу до бази.
// Твори й автори РЕАЛЬНІ (див. catalogData.ts), а користувачі, оцінки й рецензії згенеровані.
// Генератор псевдовипадкових чисел має фіксоване зерно, тому набір даних щоразу однаковий.
import { CATALOG_TEXT } from './catalogData';

export const COUNTS = { users: 300, ratings: 4000, reviews: 900 };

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
  ratings: { userId: number; workId: number; score: number; daysAgo: number }[];
  reviews: { userId: number; workId: number; body: string; hasSpoilers: boolean; daysAgo: number }[];
}

// Порядок жанрів визначає їхні id (1..12)
const GENRE_CODES: [string, string][] = [
  ['sf', 'Фантастика'],
  ['fy', 'Фентезі'],
  ['dt', 'Детектив'],
  ['dr', 'Драма'],
  ['cm', 'Комедія'],
  ['th', 'Трилер'],
  ['hi', 'Історичний'],
  ['ad', 'Пригоди'],
  ['ro', 'Романтика'],
  ['hr', 'Жахи'],
  ['dc', 'Документальний'],
  ['bi', 'Біографія'],
];
const GENRES = GENRE_CODES.map((g) => g[1]);

interface CatalogWork {
  kind: 'book' | 'film';
  title: string;
  year: number;
  genres: string[];
  author: string;
}
interface CatalogAuthor {
  name: string;
  birthYear: number;
  kind: 'book' | 'film';
}

// Розбір текстового каталогу: «@b Автор;рік» відкриває блок автора, рядки нижче це його твори
function parseCatalog(text: string) {
  const authors: CatalogAuthor[] = [];
  const works: CatalogWork[] = [];
  let cur: CatalogAuthor | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('@')) {
      const kind = line[1] === 'b' ? 'book' : 'film';
      const [name, year] = line.slice(3).split(';');
      cur = { name: name.trim(), birthYear: Number(year), kind };
      authors.push(cur);
    } else if (cur) {
      const [title, year, genres] = line.split(';');
      works.push({
        kind: cur.kind,
        title: title.trim(),
        year: Number(year),
        genres: genres.trim().split(/\s+/),
        author: cur.name,
      });
    }
  }
  return { authors, works };
}

const OPENERS_BOOK = [
  'Читається легко, відірватися важко.',
  'Сильна книга з виразною мовою.',
  'Очікував більшого, але загалом непогано.',
  'Книга, до якої хочеться повертатися.',
  'Персонажі вийшли живими та переконливими.',
  'Хороший сюжет, місцями затягнутий.',
];
const OPENERS_FILM = [
  'Дуже атмосферне кіно.',
  'Сильна режисура й операторська робота.',
  'Очікував більшого, але дивитися було цікаво.',
  'Фільм, який варто побачити на великому екрані.',
  'Акторська гра на висоті.',
  'Хороший сюжет, місцями затягнутий.',
];
const MIDDLES = [
  'Особливо вдалими вийшли діалоги.',
  'Темп розповіді рівний і не втомлює.',
  'Кінцівка змусила замислитися.',
  'Є кілька сильних сцен, які запам’ятовуються.',
  'Подача й стиль викликають повагу.',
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
  const normal = () => rand() + rand() + rand() - 1.5; // приблизно нормальний розподіл, межі ±1,5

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

  // Реальний каталог: автори в порядку каталогу, твори перемішані (щоб «відомість» не залежала від порядку в файлі)
  const catalog = parseCatalog(CATALOG_TEXT);
  const authors: SeedData['authors'] = catalog.authors.map((a) => ({
    name: a.name,
    bio:
      a.kind === 'book'
        ? 'Автор творів, представлених у каталозі спільноти.'
        : 'Режисер фільмів, представлених у каталозі спільноти.',
    birthYear: a.birthYear,
  }));
  const authorId = new Map(catalog.authors.map((a, i) => [a.name, i + 1]));
  const shuffled = [...catalog.works];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = int(0, i);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const works: SeedData['works'] = [];
  const workGenres: SeedData['workGenres'] = [];
  const workAuthors: SeedData['workAuthors'] = [];
  shuffled.forEach((w, idx) => {
    const id = idx + 1;
    const genreNames = w.genres.map((c) => GENRE_CODES.find((g) => g[0] === c)![1].toLowerCase());
    const who = w.kind === 'book' ? 'Автор' : 'Режисер';
    works.push({
      kind: w.kind,
      title: w.title,
      year: w.year,
      daysAgo: int(0, 900),
      description: `${who}: ${w.author}. ${w.kind === 'book' ? 'Книга' : 'Фільм'}, ${w.year} рік. Жанри: ${genreNames.join(', ')}.`,
    });
    for (const c of w.genres) workGenres.push([id, GENRE_CODES.findIndex((g) => g[0] === c) + 1]);
    workAuthors.push([id, authorId.get(w.author)!]);
  });
  const nWorks = works.length;

  // Оцінки: кожен твір має «базову якість» (приблизно 5–9), популярність нерівномірна, пара (користувач, твір) унікальна
  const quality = works.map(() => 6.9 + normal() * 2.2);
  const ratings: SeedData['ratings'] = [];
  const seen = new Set<string>();
  while (ratings.length < COUNTS.ratings) {
    const userId = int(1, COUNTS.users);
    const workId = 1 + Math.floor(rand() ** 2 * nWorks);
    const key = `${userId}-${workId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const score = Math.min(10, Math.max(1, Math.round(quality[workId - 1] + normal() * 1.6)));
    ratings.push({ userId, workId, score, daysAgo: int(0, 60) });
  }

  const reviews: SeedData['reviews'] = [];
  for (let i = 0; i < COUNTS.reviews; i++) {
    const workId = int(1, nWorks);
    const hasSpoilers = rand() < 0.2;
    const opener = pick(works[workId - 1].kind === 'book' ? OPENERS_BOOK : OPENERS_FILM);
    const body = [opener, pick(MIDDLES), hasSpoilers ? pick(SPOILERS) : ''].filter(Boolean).join(' ');
    reviews.push({ userId: int(1, COUNTS.users), workId, body, hasSpoilers, daysAgo: int(0, 600) });
  }

  return { users, authors, genres: GENRES, works, workGenres, workAuthors, ratings, reviews };
}

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import { config } from '../config';
import { AppError } from '../errors';

export interface RegisterInput {
  email: string;
  username: string;
  password: string;
}

interface PgError {
  code?: string;
  constraint?: string;
}

export async function register(pool: Pool, input: RegisterInput) {
  // Пароль зберігається лише у вигляді хешу (bcrypt)
  const hash = await bcrypt.hash(input.password, 10);
  try {
    const res = await pool.query(
      `INSERT INTO users (email, username, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, username, role`,
      [input.email.toLowerCase(), input.username, hash],
    );
    return res.rows[0] as { id: number; email: string; username: string; role: string };
  } catch (e) {
    const err = e as PgError;
    // 23505 = порушення унікальності; це гарантує індекс у базі, а не перевірка в коді
    if (err.code === '23505') {
      const isEmail = err.constraint?.includes('email');
      throw new AppError(
        409,
        isEmail ? 'email-taken' : 'username-taken',
        isEmail ? 'Ця пошта вже зареєстрована' : 'Це ім’я користувача вже зайняте',
      );
    }
    throw e;
  }
}

export async function login(pool: Pool, email: string, password: string) {
  const res = await pool.query(
    'SELECT id, email, username, role, password_hash FROM users WHERE email = $1',
    [email.toLowerCase()],
  );
  const user = res.rows[0];
  const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
  // Однакова відповідь і для невірної пошти, і для невірного пароля
  if (!user || !ok) {
    throw new AppError(401, 'invalid-credentials', 'Невірна пошта або пароль');
  }
  const token = jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: '7d',
  });
  return { token, user: { id: user.id, email: user.email, username: user.username, role: user.role } };
}

import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdir, writeFile } from 'node:fs/promises'
import jwt from 'jsonwebtoken'
import nodemailer from 'nodemailer'
import { rateLimit } from 'express-rate-limit'
import { check, pool, transaction } from './data.mjs'
const derive = promisify(scrypt)
const secret = process.env.JWT_SECRET
check(secret?.length >= 32, 'Настройте JWT_SECRET')
const userFields = 'id,email,name,avatar,role'
const digest = (s) => createHash('sha256').update(s).digest('hex')
function emailValue(value) {
  const email = String(value ?? '')
    .trim()
    .toLowerCase()
  check(
    email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    'Проверьте email',
  )
  return email
}
function nameValue(value) {
  check(
    typeof value === 'string' &&
      value.trim().length > 0 &&
      value.trim().length <= 80,
    'Имя должно содержать от 1 до 80 символов',
  )
  return value.trim()
}
async function hash(password) {
  check(
    typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 128,
    'Пароль должен содержать от 8 до 128 символов',
  )
  const salt = randomBytes(16).toString('hex')
  return salt + ':' + (await derive(password, salt, 64)).toString('hex')
}
function issue(res, user) {
  const { version, ...publicUser } = user
  res.json({
    user: publicUser,
    token: jwt.sign({ sub: String(user.id), v: version }, secret, {
      expiresIn: '7d',
      algorithm: 'HS256',
    }),
  })
}
export async function identify(req, res, next) {
  if (!req.headers.authorization) return next()
  let claims
  try {
    claims = jwt.verify(
      req.headers.authorization.replace(/^Bearer /, ''),
      secret,
      { algorithms: ['HS256'] },
    )
  } catch {
    return res.status(401).json({ error: 'Войдите снова' })
  }
  const { rows } = await pool.query(
    'SELECT ' +
      userFields +
      ' FROM cm_users WHERE id=$1 AND version=$2 AND NOT blocked',
    [claims.sub, claims.v],
  )
  check(rows[0], 'Войдите снова', 401)
  req.user = rows[0]
  next()
}
export function signed(req, res, next) {
  check(req.user, 'Войдите в аккаунт', 401)
  next()
}
export function admin(req, res, next) {
  check(req.user?.role === 'admin', 'Нужны права администратора', 403)
  next()
}
export function authRoutes(app) {
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60000,
      limit: 60,
      message: { error: 'Слишком много попыток. Попробуйте позже.' },
    }),
  )
  app.post('/api/auth/register', async (req, res) => {
    const { email, name, password } = req.body
    const { rows } = await pool.query(
      'INSERT INTO cm_users(email,name,pw) VALUES($1,$2,$3) RETURNING ' +
        userFields +
        ',version',
      [emailValue(email), nameValue(name), await hash(password)],
    )
    issue(res, rows[0])
  })
  app.post('/api/auth/login', async (req, res) => {
    const { rows } = await pool.query(
      'SELECT ' +
        userFields +
        ',version,pw,blocked FROM cm_users WHERE email=$1',
      [emailValue(req.body.email)],
    )
    const row = rows[0],
      password = req.body.password
    check(
      typeof password === 'string' && password.length <= 128,
      'Проверьте пароль',
    )
    const [salt, stored] = (row?.pw ?? 'dummy:' + '00'.repeat(64)).split(':')
    const ok = timingSafeEqual(
      await derive(password, salt, 64),
      Buffer.from(stored, 'hex'),
    )
    check(row && !row.blocked && ok, 'Неверный email или пароль', 401)
    delete row.pw
    delete row.blocked
    issue(res, row)
  })
  app.post('/api/auth/recover', async (req, res) => {
    const email = emailValue(req.body.email)
    const { rows } = await pool.query(
      'SELECT id FROM cm_users WHERE email=$1 AND NOT blocked',
      [email],
    )
    if (rows.length) {
      const token = randomBytes(32).toString('hex')
      await pool.query(
        "INSERT INTO cm_resets VALUES($1,$2,now()+interval '30 minutes')",
        [digest(token), rows[0].id],
      )
      const link = new URL('/?reset=' + token, process.env.APP_URL).href
      if (process.env.SMTP_URL) {
        await nodemailer
          .createTransport(process.env.SMTP_URL)
          .sendMail({
            from: process.env.MAIL_FROM,
            to: email,
            subject: 'CineMood — восстановление пароля',
            text: link,
          })
      } else {
        check(
          process.env.NODE_ENV !== 'production',
          'Почтовый сервер не настроен',
          503,
        )
        const folder = process.env.MAIL_PREVIEW_DIR || '.local/mail'
        await mkdir(folder, { recursive: true })
        await writeFile(
          folder + '/' + randomBytes(10).toString('hex') + '.txt',
          email + '\n' + link,
          { mode: 0o600 },
        )
      }
    }
    res.json({ ok: true })
  })
  app.post('/api/auth/reset', async (req, res) => {
    const password = await hash(req.body.password)
    await transaction(async (db) => {
      const { rows } = await db.query(
        'DELETE FROM cm_resets WHERE hash=$1 AND expires>now() RETURNING uid',
        [digest(String(req.body.token ?? ''))],
      )
      check(rows.length, 'Ссылка недействительна')
      await db.query(
        'UPDATE cm_users SET pw=$1,version=version+1 WHERE id=$2',
        [password, rows[0].uid],
      )
      await db.query('DELETE FROM cm_resets WHERE uid=$1', [rows[0].uid])
    })
    res.json({ ok: true })
  })
  app.get('/api/me', signed, (req, res) => res.json(req.user))
  app.patch('/api/me', signed, async (req, res) => {
    const avatar = String(req.body.avatar ?? '')
    check(
      !avatar ||
        (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar) &&
          avatar.length < 700000),
      'Выберите JPEG, PNG или WebP до 500 КБ',
    )
    const { rows } = await pool.query(
      'UPDATE cm_users SET email=$1,name=$2,avatar=$3 WHERE id=$4 RETURNING ' +
        userFields,
      [
        emailValue(req.body.email),
        nameValue(req.body.name),
        avatar,
        req.user.id,
      ],
    )
    res.json(rows[0])
  })
}

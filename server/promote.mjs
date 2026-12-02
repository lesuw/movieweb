import { pool } from './data.mjs'
try {
  const email = process.argv[2]?.trim().toLowerCase()
  if (!email) throw Error('Укажите email зарегистрированного администратора')
  const result = await pool.query(
    "UPDATE cm_users SET role='admin',version=version+1 WHERE email=$1 AND NOT blocked",
    [email],
  )
  if (!result.rowCount) throw Error('Пользователь не найден')
  console.log('Роль назначена. Войдите снова.')
} finally {
  await pool.end()
}

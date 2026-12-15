import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'dev_fallback_secret_set_env_in_prod'
const JWT_EXPIRES = process.env.JWT_EXPIRES || '24h'

if (!process.env.JWT_SECRET) {
  console.warn('⚠️ JWT_SECRET not set in environment; using development fallback')
}

export async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10)
  return await bcrypt.hash(password, salt)
}

export async function comparePassword(password, hashed) {
  return await bcrypt.compare(password, hashed)
}

export function generateToken(userId) {
  return jwt.sign(
    { user_id: userId },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  )
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch (err) {
    return null
  }
}
// Simple JWT-based auth utilities for multi-tenant app
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET || 'MA_TOOL_JWT_SECRET'

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch (e) {
    return null
  }
}

module.exports = { generateToken, verifyToken }

/**
 * VoiceLock - Authentication
 * Secure user auth with bcrypt
 */

const bcrypt = require('bcrypt');
const { createUser, getUserByEmail, getUserById } = require('./database');

const SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function validateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length >= 3 && trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

function validatePassword(password) {
  if (!password || typeof password !== 'string') return false;
  if (password.length < MIN_PASSWORD_LENGTH) return false;
  // Require at least one letter and one number
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  return hasLetter && hasNumber;
}

async function hashPassword(plain) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

async function registerUser(email, password) {
  if (!validateEmail(email)) {
    throw new Error('Invalid email address');
  }
  if (!validatePassword(password)) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters with letters and numbers`);
  }
  const passwordHash = await hashPassword(password);
  const id = require('crypto').randomUUID();
  return createUser({ id, email, passwordHash });
}

async function authenticateUser(email, password) {
  if (!email || !password) return null;
  const user = getUserByEmail(email);
  if (!user) return null;
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) return null;
  return { id: user.id, email: user.email, created_at: user.created_at };
}

function getSafeUser(user) {
  if (!user) return null;
  return { id: user.id, email: user.email, created_at: user.created_at };
}

module.exports = {
  validateEmail,
  validatePassword,
  hashPassword,
  verifyPassword,
  registerUser,
  authenticateUser,
  getSafeUser,
  getUserById,
  MIN_PASSWORD_LENGTH
};

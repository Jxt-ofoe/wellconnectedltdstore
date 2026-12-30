const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { getJwtSecret } = require('../middleware/auth');

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const trimmedEmail = email.trim().toLowerCase();

    const result = await db.execute({
      sql: 'SELECT id, email, password, role, COALESCE(token_version, 0) AS token_version FROM users WHERE email = ?',
      args: [trimmedEmail],
    });

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, tokenVersion: Number(user.token_version || 0) },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '8h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword || typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }

    if (newPassword.length < 12) {
      return res.status(400).json({ error: 'New password must be at least 12 characters' });
    }

    const result = await db.execute({
      sql: 'SELECT id, email, password, role, COALESCE(token_version, 0) AS token_version FROM users WHERE id = ?',
      args: [userId],
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    const nextVersion = Number(user.token_version || 0) + 1;

    await db.execute({
      sql: 'UPDATE users SET password = ?, token_version = ? WHERE id = ?',
      args: [hashedPassword, nextVersion, userId],
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, tokenVersion: nextVersion },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '8h' }
    );

    res.json({ message: 'Password changed successfully', token });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  }
};

module.exports = { login, changePassword };

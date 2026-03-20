import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import session from 'express-session';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

declare module 'express-session' {
  interface SessionData {
    userId: any;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database('vemuri.db');

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    preferred_name TEXT DEFAULT 'VEMURI'
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT,
    transcript TEXT,
    notes TEXT,
    audio_path TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json());
  app.use(session({
    secret: 'vemuri-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
      secure: true,
      sameSite: 'none',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  // Auth Middleware
  const isAuthenticated = (req: any, res: any, next: any) => {
    if (req.session.userId) return next();
    res.status(401).json({ error: 'Unauthorized' });
  };

  // Auth Routes
  app.post('/api/auth/signup', (req, res) => {
    const { email, password, preferred_name } = req.body;
    try {
      const name = preferred_name || 'VEMURI';
      const stmt = db.prepare('INSERT INTO users (email, password, preferred_name) VALUES (?, ?, ?)');
      const result = stmt.run(email, password, name);
      req.session.userId = result.lastInsertRowid;
      res.json({ success: true, userId: result.lastInsertRowid, preferred_name: name });
    } catch (e) {
      res.status(400).json({ error: 'Email already exists' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ? AND password = ?').get(email, password) as any;
    if (user) {
      req.session.userId = user.id;
      res.json({ success: true, user });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Not logged in' });
    const user = db.prepare('SELECT id, email, preferred_name FROM users WHERE id = ?').get(req.session.userId) as any;
    res.json(user);
  });

  app.post('/api/user/update-name', isAuthenticated, (req, res) => {
    const { name } = req.body;
    db.prepare('UPDATE users SET preferred_name = ? WHERE id = ?').run(name, req.session.userId);
    res.json({ success: true });
  });

  // Session Routes
  app.get('/api/sessions', isAuthenticated, (req, res) => {
    const sessions = db.prepare('SELECT * FROM sessions WHERE user_id = ? ORDER BY created_at DESC').all(req.session.userId);
    res.json(sessions);
  });

  app.post('/api/sessions', isAuthenticated, (req, res) => {
    const { title, transcript, notes } = req.body;
    try {
      const stmt = db.prepare('INSERT INTO sessions (user_id, title, transcript, notes) VALUES (?, ?, ?, ?)');
      const result = stmt.run(req.session.userId, title, transcript, notes);
      res.json({ success: true, id: Number(result.lastInsertRowid) });
    } catch (e) {
      console.error('Error creating session:', e);
      res.status(500).json({ error: 'Failed to create session' });
    }
  });

  app.put('/api/sessions/:id', isAuthenticated, (req, res) => {
    const { title, transcript, notes } = req.body;
    const { id } = req.params;
    
    try {
      let query = 'UPDATE sessions SET ';
      const params: any[] = [];
      const updates: string[] = [];
      
      if (title !== undefined) { updates.push('title = ?'); params.push(title); }
      if (transcript !== undefined) { updates.push('transcript = ?'); params.push(transcript); }
      if (notes !== undefined) { updates.push('notes = ?'); params.push(notes); }
      
      if (updates.length === 0) return res.json({ success: true });
      
      query += updates.join(', ') + ' WHERE id = ? AND user_id = ?';
      params.push(id, req.session.userId);
      
      db.prepare(query).run(...params);
      res.json({ success: true });
    } catch (e) {
      console.error('Error updating session:', e);
      res.status(500).json({ error: 'Failed to update session' });
    }
  });

  app.delete('/api/sessions/:id', isAuthenticated, (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(id, req.session.userId);
    res.json({ success: true });
  });

  // Memory Routes
  app.get('/api/memories', isAuthenticated, (req, res) => {
    const memories = db.prepare('SELECT * FROM memories WHERE user_id = ? ORDER BY created_at DESC').all(req.session.userId);
    res.json(memories);
  });

  app.post('/api/memories', isAuthenticated, (req, res) => {
    const { content } = req.body;
    db.prepare('INSERT INTO memories (user_id, content) VALUES (?, ?)').run(req.session.userId, content);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

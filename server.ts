import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import Database from 'better-sqlite3';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cron from 'node-cron';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key';
const PORT = 3000;

// Initialize Database
function initDb() {
  const db = new Database('./database.sqlite');
  
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password TEXT,
      role TEXT,
      name TEXT,
      student_id TEXT UNIQUE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      type TEXT,
      status TEXT DEFAULT 'pending',
      file_path TEXT,
      file_name TEXT,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(student_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER,
      admin_id INTEGER,
      status TEXT,
      comment TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(document_id) REFERENCES documents(id),
      FOREIGN KEY(admin_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      message TEXT,
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(student_id) REFERENCES users(id)
    );
  `);

  // Create default admin if not exists
  const admin = db.prepare('SELECT * FROM users WHERE role = ?').get('admin');
  if (!admin) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)')
      .run('admin@clearance.edu', hashedPassword, 'admin', 'System Administrator');
  }

  return db;
}

async function startServer() {
  console.log('Starting server...');
  try {
    const app = express();
    console.log('Initializing database...');
    const db = initDb();
    console.log('Database initialized successfully.');

    app.use(express.json());

    // Multer setup for file uploads
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }

    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
      }
    });

    const upload = multer({ storage });

    // Middleware for Auth
    const authenticateToken = (req: any, res: any, next: any) => {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) return res.sendStatus(401);

      jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
      });
    };

    const isAdmin = (req: any, res: any, next: any) => {
      if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      next();
    };

    // Auth Routes
    app.post('/api/auth/register', (req, res) => {
      const { email, password, name, student_id, role = 'student' } = req.body;
      try {
        const hashedPassword = bcrypt.hashSync(password, 10);
        const result = db.prepare(
          'INSERT INTO users (email, password, name, student_id, role) VALUES (?, ?, ?, ?, ?)'
        ).run(email, hashedPassword, name, student_id, role);
        res.status(201).json({ id: result.lastInsertRowid });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    });

    app.post('/api/auth/login', (req, res) => {
      const { email, password } = req.body;
      const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET);
      res.json({ token, user: { id: user.id, email: user.email, role: user.role, name: user.name, student_id: user.student_id } });
    });

    // Document Routes
    app.post('/api/documents/upload', authenticateToken, upload.single('document'), (req: any, res) => {
      const { type } = req.body;
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'No file uploaded' });

      try {
        const result = db.prepare(
          'INSERT INTO documents (student_id, type, file_path, file_name) VALUES (?, ?, ?, ?)'
        ).run(req.user.id, type, file.path, file.originalname);
        
        db.prepare(
          'INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)'
        ).run(req.user.id, 'upload', `Uploaded document: ${type} (${file.originalname})`);

        res.status(201).json({ id: result.lastInsertRowid });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    app.get('/api/documents/my', authenticateToken, (req: any, res) => {
      const docs = db.prepare('SELECT * FROM documents WHERE student_id = ? ORDER BY uploaded_at DESC').all(req.user.id);
      res.json(docs);
    });

    app.get('/api/documents/pending', authenticateToken, isAdmin, (req, res) => {
      const docs = db.prepare(`
        SELECT d.*, u.name as student_name, u.student_id as student_reg_id 
        FROM documents d 
        JOIN users u ON d.student_id = u.id 
        WHERE d.status = 'pending' 
        ORDER BY d.uploaded_at ASC
      `).all();
      res.json(docs);
    });

    app.post('/api/documents/:id/approve', authenticateToken, isAdmin, (req: any, res) => {
      const { id } = req.params;
      const { status, comment } = req.body; // status: approved or rejected

      try {
        db.prepare('UPDATE documents SET status = ? WHERE id = ?').run(status, id);
        db.prepare(
          'INSERT INTO approvals (document_id, admin_id, status, comment) VALUES (?, ?, ?, ?)'
        ).run(id, req.user.id, status, comment);
        
        const docInfo: any = db.prepare('SELECT student_id, type FROM documents WHERE id = ?').get(id);
        db.prepare(
          'INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)'
        ).run(req.user.id, status, `Admin ${status} document ID ${id} (${docInfo.type})`);

        res.json({ message: `Document ${status}` });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    app.get('/api/audit-trail', authenticateToken, isAdmin, (req, res) => {
      const logs = db.prepare(`
        SELECT a.*, u.name as user_name, u.role 
        FROM audit_logs a 
        JOIN users u ON a.user_id = u.id 
        ORDER BY a.timestamp DESC 
        LIMIT 100
      `).all();
      res.json(logs);
    });

    // Serve uploaded files
    app.get('/api/files/:filename', authenticateToken, (req, res) => {
      const filePath = path.join(uploadDir, req.params.filename);
      if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
      } else {
        res.status(404).send('File not found');
      }
    });

    // Automated Reminders Cron (Every day at 9 AM)
    cron.schedule('0 9 * * *', () => {
      console.log('Running automated reminders check...');
      const pendingDocs: any[] = db.prepare(`
        SELECT d.*, u.email, u.name 
        FROM documents d 
        JOIN users u ON d.student_id = u.id 
        WHERE d.status = 'pending' AND d.uploaded_at < datetime('now', '-3 days')
      `).all();

      for (const doc of pendingDocs) {
        // In a real app, send email here. For now, log to database.
        db.prepare(
          'INSERT INTO reminders (student_id, message) VALUES (?, ?)'
        ).run(doc.student_id, `Reminder: Your document "${doc.type}" is still pending approval after 3 days.`);
        console.log(`Reminder logged for ${doc.name} regarding ${doc.type}`);
      }
    });

    // Vite middleware
    if (process.env.NODE_ENV !== 'production') {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

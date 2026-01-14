const express = require('express');
const cors = require('cors');
const db = require('./database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 5000;
const SECRET_KEY = 'disertatie-secret-key';

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Asigură-te că folderul uploads există
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// Configurare upload fișiere
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({ 
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB max
    },
    fileFilter: (req, file, cb) => {
        // Acceptă doar anumite tipuri de fișiere
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'image/jpeg',
            'image/png',
            'image/jpg'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only PDF, Word, JPEG, PNG files are allowed.'));
        }
    }
});

// Rute de test
app.get('/', (req, res) => {
    res.json({ 
        message: 'Backend API is running!', 
        endpoints: [
            '/api/register - POST',
            '/api/login - POST', 
            '/api/sessions - GET/POST',
            '/api/requests - POST/PUT',
            '/api/my-requests - GET'
        ] 
    });
});

app.get('/api/test-db', (req, res) => {
    db.all('SELECT * FROM users', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ users: rows });
    });
});

// Middleware autentificare
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.sendStatus(401);
    
    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// ========== RUTE AUTENTIFICARE ==========

// Înregistrare utilizator
app.post('/api/register', async (req, res) => {
    const { email, password, name, role } = req.body;
    
    // Validare simplă
    if (!email || !password || !name || !role) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    if (!['student', 'profesor'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
    }
    
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(
            'INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)',
            [email, hashedPassword, name, role],
            function(err) {
                if (err) {
                    return res.status(400).json({ error: 'Email already exists' });
                }
                res.json({ 
                    id: this.lastID, 
                    email, 
                    name, 
                    role,
                    message: 'Registration successful' 
                });
            }
        );
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }
    
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err || !user) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }
        
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            SECRET_KEY,
            { expiresIn: '24h' }
        );
        
        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role
            }
        });
    });
});

// Verifică autentificare
app.get('/api/verify', authenticateToken, (req, res) => {
    res.json({ user: req.user });
});

// ========== RUTE SESIUNI ==========

// Creează sesiune (doar profesori)
app.post('/api/sessions', authenticateToken, (req, res) => {
    if (req.user.role !== 'profesor') {
        return res.status(403).json({ error: 'Only professors can create sessions' });
    }
    
    const { start_date, end_date, max_students } = req.body;
    
    if (!start_date || !end_date) {
        return res.status(400).json({ error: 'Start and end dates are required' });
    }
    
    // Verifică că datele sunt valide
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const now = new Date();
    
    if (startDate >= endDate) {
        return res.status(400).json({ error: 'End date must be after start date' });
    }
    
    if (startDate < now) {
        return res.status(400).json({ error: 'Start date must be in the future' });
    }
    
    // Verifică suprapunerea sesiunilor
    db.get(
        `SELECT COUNT(*) as count FROM sessions 
         WHERE profesor_id = ? 
         AND (
             (start_date <= ? AND end_date >= ?) OR
             (start_date <= ? AND end_date >= ?) OR
             (start_date >= ? AND end_date <= ?)
         )`,
        [req.user.id, start_date, start_date, end_date, end_date, start_date, end_date],
        (err, result) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            if (result.count > 0) {
                return res.status(400).json({ error: 'Session overlaps with existing sessions' });
            }
            
            // Creează sesiunea
            db.run(
                `INSERT INTO sessions (profesor_id, start_date, end_date, max_students) 
                 VALUES (?, ?, ?, ?)`,
                [req.user.id, start_date, end_date, max_students || 5],
                function(err) {
                    if (err) {
                        return res.status(400).json({ error: err.message });
                    }
                    res.json({ 
                        id: this.lastID, 
                        message: 'Session created successfully',
                        session: {
                            id: this.lastID,
                            profesor_id: req.user.id,
                            start_date,
                            end_date,
                            max_students: max_students || 5
                        }
                    });
                }
            );
        }
    );
});

// Obține sesiuni
app.get('/api/sessions', authenticateToken, (req, res) => {
    let query = `
        SELECT s.*, u.name as professor_name,
               (SELECT COUNT(*) FROM requests r WHERE r.session_id = s.id AND r.status = 'approved') as approved_count
        FROM sessions s 
        JOIN users u ON s.profesor_id = u.id
        WHERE s.end_date > datetime('now')
        ORDER BY s.start_date ASC
    `;
    
    if (req.user.role === 'profesor') {
        query += ' AND s.profesor_id = ?';
        db.all(query, [req.user.id], (err, sessions) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json(sessions);
        });
    } else {
        db.all(query, [], (err, sessions) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json(sessions);
        });
    }
});

// ========== RUTE CERERI ==========

// Creează cerere (doar studenți)
app.post('/api/requests', authenticateToken, (req, res) => {
    if (req.user.role !== 'student') {
        return res.status(403).json({ error: 'Only students can create requests' });
    }
    
    const { session_id } = req.body;
    
    if (!session_id) {
        return res.status(400).json({ error: 'Session ID is required' });
    }
    
    // Verifică dacă sesiunea există și este activă
    db.get(
        `SELECT s.* FROM sessions s 
         WHERE s.id = ? AND s.end_date > datetime('now')`,
        [session_id],
        (err, session) => {
            if (err || !session) {
                return res.status(400).json({ error: 'Invalid or expired session' });
            }
            
            // Verifică dacă studentul are deja o cerere aprobată
            db.get(
                `SELECT COUNT(*) as count FROM requests 
                 WHERE student_id = ? AND status = 'approved'`,
                [req.user.id],
                (err, result) => {
                    if (err) {
                        return res.status(500).json({ error: err.message });
                    }
                    
                    if (result.count > 0) {
                        return res.status(400).json({ 
                            error: 'You already have an approved request with another professor' 
                        });
                    }
                    
                    // Verifică dacă studentul a aplicat deja la această sesiune
                    db.get(
                        `SELECT COUNT(*) as count FROM requests 
                         WHERE student_id = ? AND session_id = ?`,
                        [req.user.id, session_id],
                        (err, existingRequest) => {
                            if (err) {
                                return res.status(500).json({ error: err.message });
                            }
                            
                            if (existingRequest.count > 0) {
                                return res.status(400).json({ 
                                    error: 'You have already applied to this session' 
                                });
                            }
                            
                            // Creează cererea nouă
                            db.run(
                                `INSERT INTO requests (student_id, session_id, status) VALUES (?, ?, 'pending')`,
                                [req.user.id, session_id],
                                function(err) {
                                    if (err) {
                                        return res.status(400).json({ error: err.message });
                                    }
                                    res.json({ 
                                        id: this.lastID, 
                                        message: 'Request submitted successfully' 
                                    });
                                }
                            );
                        }
                    );
                }
            );
        }
    );
});

// Actualizează cerere cu upload fișier
app.put('/api/requests/:id', authenticateToken, upload.single('file'), async (req, res) => {
    const { status, professor_response } = req.body;
    const requestId = req.params.id;
    
    try {
        if (req.user.role === 'profesor') {
            // PROFESORUL aprobă/respinge
            // Mai întâi, obține cererea curentă
            db.get('SELECT * FROM requests WHERE id = ?', [requestId], async (err, request) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                
                if (!request) {
                    return res.status(404).json({ error: 'Request not found' });
                }
                
                // Verifică dacă profesorul este proprietarul sesiunii
                db.get('SELECT * FROM sessions WHERE id = ? AND profesor_id = ?', 
                    [request.session_id, req.user.id], 
                    (err, session) => {
                        if (err || !session) {
                            return res.status(403).json({ error: 'Not authorized to update this request' });
                        }
                        
                        // Dacă profesorul aprobă, verifică dacă studentul are deja o cerere aprobată
                        if (status === 'approved') {
                            db.get(`SELECT COUNT(*) as count FROM requests 
                                   WHERE student_id = ? AND status = 'approved' AND id != ?`,
                                [request.student_id, requestId],
                                (err, result) => {
                                    if (err) {
                                        return res.status(500).json({ error: err.message });
                                    }
                                    
                                    if (result.count > 0) {
                                        return res.status(400).json({ 
                                            error: 'Student already has an approved request with another professor' 
                                        });
                                    }
                                    
                                    // Verifică dacă mai sunt locuri în sesiune
                                    db.get(`SELECT COUNT(*) as count FROM requests 
                                           WHERE session_id = ? AND status = 'approved'`,
                                        [request.session_id],
                                        (err, approvedCount) => {
                                            if (err) {
                                                return res.status(500).json({ error: err.message });
                                            }
                                            
                                            if (approvedCount.count >= session.max_students) {
                                                return res.status(400).json({ 
                                                    error: 'Session is full. Maximum students reached.' 
                                                });
                                            }
                                            
                                            // Actualizează cererea
                                            let updateQuery = `UPDATE requests SET status = ?, professor_response = ?`;
                                            let params = [status, professor_response || ''];
                                            
                                            if (req.file) {
                                                updateQuery += `, professor_file = ?`;
                                                params.push(req.file.filename);
                                            }
                                            
                                            updateQuery += ` WHERE id = ?`;
                                            params.push(requestId);
                                            
                                            db.run(updateQuery, params, function(err) {
                                                if (err) {
                                                    return res.status(400).json({ error: err.message });
                                                }
                                                res.json({ 
                                                    message: 'Request approved successfully',
                                                    file: req.file ? req.file.filename : null
                                                });
                                            });
                                        }
                                    );
                                }
                            );
                        } else {
                            // Doar respingere
                            let updateQuery = `UPDATE requests SET status = ?, professor_response = ?`;
                            let params = [status, professor_response || '', requestId];
                            
                            db.run(updateQuery, params, function(err) {
                                if (err) {
                                    return res.status(400).json({ error: err.message });
                                }
                                res.json({ 
                                    message: 'Request rejected',
                                    reason: professor_response 
                                });
                            });
                        }
                    }
                );
            });
        } else {
            // STUDENTUL încarcă fișierul semnat (doar dacă cererea este aprobată)
            if (!req.file) {
                return res.status(400).json({ error: 'File is required' });
            }
            
            // Verifică dacă cererea este aprobată și aparține studentului
            db.get('SELECT status FROM requests WHERE id = ? AND student_id = ?', 
                [requestId, req.user.id], 
                (err, request) => {
                    if (err || !request) {
                        return res.status(404).json({ error: 'Request not found or not authorized' });
                    }
                    
                    if (request.status !== 'approved') {
                        return res.status(400).json({ 
                            error: 'You can only upload files for approved requests' 
                        });
                    }
                    
                    // Actualizează cu fișierul studentului
                    db.run(
                        `UPDATE requests SET student_file = ? WHERE id = ?`,
                        [req.file.filename, requestId],
                        function(err) {
                            if (err) {
                                return res.status(400).json({ error: err.message });
                            }
                            res.json({ 
                                message: 'File uploaded successfully',
                                filename: req.file.filename
                            });
                        }
                    );
                }
            );
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Obține cererile mele
app.get('/api/my-requests', authenticateToken, (req, res) => {
    if (req.user.role === 'student') {
        db.all(
            `SELECT r.*, u.name as professor_name, u.email as professor_email,
                    s.start_date, s.end_date, s.max_students
             FROM requests r
             JOIN sessions s ON r.session_id = s.id
             JOIN users u ON s.profesor_id = u.id
             WHERE r.student_id = ?
             ORDER BY r.created_at DESC`,
            [req.user.id],
            (err, requests) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json(requests);
            }
        );
    } else {
        db.all(
            `SELECT r.*, u.name as student_name, u.email as student_email,
                    s.start_date, s.end_date, s.max_students
             FROM requests r
             JOIN users u ON r.student_id = u.id
             JOIN sessions s ON r.session_id = s.id
             WHERE s.profesor_id = ?
             ORDER BY r.created_at DESC`,
            [req.user.id],
            (err, requests) => {
                if (err) {
                    return res.status(500).json({ error: err.message });
                }
                res.json(requests);
            }
        );
    }
});

// Ruta pentru ștergerea unui fișier (opțional, pentru cleanup)
app.delete('/api/files/:filename', authenticateToken, (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    fs.unlink(filePath, (err) => {
        if (err) {
            return res.status(404).json({ error: 'File not found' });
        }
        res.json({ message: 'File deleted successfully' });
    });
});

// Pornire server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📁 Upload folder: ${path.join(__dirname, 'uploads')}`);
    require('./database'); // Inițializează baza de date
});

// Gestionare erori neprinse
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'File too large. Maximum size is 5MB.' });
        }
        return res.status(400).json({ error: err.message });
    }
    
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});
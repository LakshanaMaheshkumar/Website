
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const { testConnection } = require('./config/db');

// Import routes
const subjectsRoutes = require('./routes/subjects');
const authRoutes = require('./routes/auth');
const serialTestsRoutes = require('./routes/serialTests');
const settingsRoutes = require('./routes/settings');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Database connection pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: 'Sakthi@05',
  database: 'adrap',
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection
// Test database connection endpoint
app.get('/api/test', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS result');
    res.json({ message: 'Database connected successfully!', result: rows[0].result });
    const result = await testConnection();
    res.json({ message: 'Database connected successfully!', result });
  } catch (error) {
    console.error('Database connection error:', error);
    res.status(500).json({ error: 'Failed to connect to database' });
  }
});

// API Routes

// Get all subjects
app.get('/api/subjects', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM subjects');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching subjects:', error);
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

// Add a new subject
app.post('/api/subjects', async (req, res) => {
  try {
    const subject = req.body;
    const [result] = await pool.query(
      'INSERT INTO subjects (id, code, name, semester, batch, section, staffName, username, password, studentUsername, studentPassword, academicYear) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [subject.id, subject.code, subject.name, subject.semester, subject.batch, subject.section, subject.staffName, subject.username, subject.password, subject.studentUsername, subject.studentPassword, subject.academicYear]
    );
    res.status(201).json({ message: 'Subject added successfully', id: subject.id });
  } catch (error) {
    console.error('Error adding subject:', error);
    res.status(500).json({ error: 'Failed to add subject' });
  }
});

// Remove a subject
app.delete('/api/subjects/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Subject not found' });
    }
    res.json({ message: 'Subject removed successfully' });
  } catch (error) {
    console.error('Error removing subject:', error);
    res.status(500).json({ error: 'Failed to remove subject' });
  }
});

// Get subjects by semester, batch, and section
app.get('/api/subjects/semester/:semester/batch/:batch/section/:section', async (req, res) => {
  try {
    const { semester, batch, section } = req.params;
    const [rows] = await pool.query(
      'SELECT * FROM subjects WHERE semester = ? AND batch = ? AND section = ?',
      [semester, batch, section]
    );
    res.json(rows);
  } catch (error) {
    console.error('Error fetching subjects by semester:', error);
    res.status(500).json({ error: 'Failed to fetch subjects by semester' });
  }
});

// Get subjects by faculty username
app.get('/api/subjects/faculty/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const [rows] = await pool.query('SELECT * FROM subjects WHERE username = ?', [username]);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching subjects by faculty:', error);
    res.status(500).json({ error: 'Failed to fetch subjects by faculty' });
  }
});

// Reset all subjects
app.post('/api/subjects/reset', async (req, res) => {
  try {
    await pool.query('TRUNCATE TABLE subjects');
    await pool.query('TRUNCATE TABLE serial_tests');
    await pool.query('UPDATE app_settings SET value = ? WHERE name = ?', ['false', 'subjects_published']);
    res.json({ message: 'All subjects and tests reset successfully' });
  } catch (error) {
    console.error('Error resetting subjects:', error);
    res.status(500).json({ error: 'Failed to reset subjects' });
  }
});

// Publish subjects
app.post('/api/subjects/publish', async (req, res) => {
  try {
    await pool.query('UPDATE app_settings SET value = ? WHERE name = ?', ['true', 'subjects_published']);
    res.json({ message: 'Subjects published successfully' });
  } catch (error) {
    console.error('Error publishing subjects:', error);
    res.status(500).json({ error: 'Failed to publish subjects' });
  }
});

// Get subjects published status
app.get('/api/subjects/published', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT value FROM app_settings WHERE name = ?', ['subjects_published']);
    const published = rows[0]?.value === 'true';
    res.json({ published });
  } catch (error) {
    console.error('Error fetching subjects published status:', error);
    res.status(500).json({ error: 'Failed to fetch subjects published status' });
  }
});

// Validate faculty credentials
app.post('/api/auth/faculty', async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.query(
      'SELECT * FROM subjects WHERE username = ? AND password = ?',
      [username, password]
    );
    const isValid = rows.length > 0;
    res.json({ isValid });
  } catch (error) {
    console.error('Error validating faculty credentials:', error);
    res.status(500).json({ error: 'Failed to validate faculty credentials' });
  }
});

// Validate student credentials
app.post('/api/auth/student', async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.query(
      'SELECT * FROM subjects WHERE studentUsername = ? AND studentPassword = ?',
      [username, password]
    );
    const isValid = rows.length > 0;
    res.json({ isValid });
  } catch (error) {
    console.error('Error validating student credentials:', error);
    res.status(500).json({ error: 'Failed to validate student credentials' });
  }
});

// Serial Tests APIs

// Get all serial tests
app.get('/api/serialtests', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM serial_tests');
    // Parse JSON fields
    const serialTests = rows.map(test => ({
      ...test,
      questionMarks: JSON.parse(test.questionMarks),
      coMarks: JSON.parse(test.coMarks),
      studentMarks: JSON.parse(test.studentMarks)
    }));
    res.json(serialTests);
  } catch (error) {
    console.error('Error fetching serial tests:', error);
    res.status(500).json({ error: 'Failed to fetch serial tests' });
  }
});

// Add a new serial test
app.post('/api/serialtests', async (req, res) => {
  try {
    const test = req.body;
    const [result] = await pool.query(
      'INSERT INTO serial_tests (id, subjectId, serialTestNumber, questionMarks, coMarks, studentMarks, batch, section) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        test.id,
        test.subjectId,
        test.serialTestNumber,
        JSON.stringify(test.questionMarks),
        JSON.stringify(test.coMarks),
        JSON.stringify(test.studentMarks),
        test.batch,
        test.section
      ]
    );
    res.status(201).json({ message: 'Serial test added successfully', id: test.id });
  } catch (error) {
    console.error('Error adding serial test:', error);
    res.status(500).json({ error: 'Failed to add serial test' });
  }
});

// Remove a serial test
app.delete('/api/serialtests/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM serial_tests WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Serial test not found' });
    }
    res.json({ message: 'Serial test removed successfully' });
  } catch (error) {
    console.error('Error removing serial test:', error);
    res.status(500).json({ error: 'Failed to remove serial test' });
  }
});

// Update student marks
app.put('/api/serialtests/:testId/student/:rollNumber', async (req, res) => {
  try {
    const { testId, rollNumber } = req.params;
    const { marks, questionMarks } = req.body;

    // First, get the current test data
    const [tests] = await pool.query('SELECT * FROM serial_tests WHERE id = ?', [testId]);
    if (tests.length === 0) {
      return res.status(404).json({ error: 'Serial test not found' });
    }

    const test = tests[0];
    const studentMarks = JSON.parse(test.studentMarks);

    // Update the marks for the specific student
    const updatedStudentMarks = studentMarks.map(student => {
      if (student.rollNumber === Number(rollNumber)) {
        return {
          ...student,
          marks,
          questionMarks: questionMarks || student.questionMarks,
          submitted: true
        };
      }
      return student;
    });

    // Update the database
    await pool.query(
      'UPDATE serial_tests SET studentMarks = ? WHERE id = ?',
      [JSON.stringify(updatedStudentMarks), testId]
    );

    res.json({ message: 'Student marks updated successfully' });
  } catch (error) {
    console.error('Error updating student marks:', error);
    res.status(500).json({ error: 'Failed to update student marks' });
  }
});

// Set batch and section settings
app.post('/api/settings/batchsection', async (req, res) => {
  try {
    const { batch, section } = req.body;
    await pool.query('UPDATE app_settings SET value = ? WHERE name = ?', [batch, 'current_batch']);
    await pool.query('UPDATE app_settings SET value = ? WHERE name = ?', [section, 'current_section']);
    res.json({ message: 'Batch and section updated successfully' });
  } catch (error) {
    console.error('Error updating batch and section:', error);
    res.status(500).json({ error: 'Failed to update batch and section' });
  }
});

// Get current batch and section
app.get('/api/settings/batchsection', async (req, res) => {
  try {
    const [batchRows] = await pool.query('SELECT value FROM app_settings WHERE name = ?', ['current_batch']);
    const [sectionRows] = await pool.query('SELECT value FROM app_settings WHERE name = ?', ['current_section']);
    res.json({
      currentBatch: batchRows[0]?.value || '2022-2026',
      currentSection: sectionRows[0]?.value || 'A'
    });
  } catch (error) {
    console.error('Error fetching batch and section:', error);
    res.status(500).json({ error: 'Failed to fetch batch and section' });
  }
});
// Register routes
app.use('/api/subjects', subjectsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/serialtests', serialTestsRoutes);
app.use('/api/settings', settingsRoutes);

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
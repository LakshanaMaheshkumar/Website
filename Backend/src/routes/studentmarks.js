const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// Reset student marks for a specific test and student
router.post("/:testId/:rollNumber/reset", async (req, res) => {
  const { testId, rollNumber } = req.params;
  const { questionMarks, coMarks, submitted } = req.body;

  try {
    const result = await pool.query(
      `UPDATE student_marks 
       SET question_marks = $1, co_marks = $2, submitted = $3
       WHERE test_id = $4 AND roll_number = $5
       RETURNING *`,
      [questionMarks, coMarks, submitted, testId, rollNumber]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Student marks not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error resetting student marks:", error);
    res.status(500).json({ error: "Failed to reset student marks" });
  }
});

module.exports = router;
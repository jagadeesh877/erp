/**
 * questionPaperRoutes.js
 * Routes for the CIA Question Paper Generator module.
 */
const router = require('express').Router();
const { verifyToken, isAdmin } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/questionPaperController');

// ── Faculty + Admin ───────────────────────────────────────────────────────────
router.get('/', verifyToken, ctrl.listPapers);
router.post('/', verifyToken, ctrl.createPaper);
router.get('/:id', verifyToken, ctrl.getPaper);
router.put('/:id', verifyToken, ctrl.updatePaper);
router.get('/:id/export/pdf', verifyToken, ctrl.exportPDF);
router.get('/:id/export/word', verifyToken, ctrl.exportWord);

// ── Faculty only (submit own paper) ──────────────────────────────────────────
router.post('/:id/submit', verifyToken, ctrl.submitPaper);

// ── Admin only ────────────────────────────────────────────────────────────────
router.delete('/:id', verifyToken, isAdmin, ctrl.deletePaper);
router.post('/:id/approve', verifyToken, isAdmin, ctrl.approvePaper);
router.post('/:id/reject', verifyToken, isAdmin, ctrl.rejectPaper);

module.exports = router;

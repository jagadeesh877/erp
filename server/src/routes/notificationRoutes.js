/**
 * notificationRoutes.js
 * HOD notification endpoints.
 * All routes require verifyToken + isHod middleware.
 */

const express = require('express');
const router = express.Router();
const { verifyToken, isHod, isAdmin, isFaculty } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/notificationController');

// GET  /api/notifications         — Get's notifications with unread count
router.get('/', verifyToken, isFaculty, ctrl.getNotifications);

// PATCH /api/notifications/mark-all-read  — Mark all as read
router.patch('/mark-all-read', verifyToken, isFaculty, ctrl.markAllAsRead);

// PATCH /api/notifications/:id/read       — Mark one as read
router.patch('/:id/read', verifyToken, isFaculty, ctrl.markAsRead);

// DELETE /api/notifications/clear-old     — Admin: clean up old records
router.delete('/clear-old', verifyToken, isAdmin, ctrl.clearOld);

module.exports = router;

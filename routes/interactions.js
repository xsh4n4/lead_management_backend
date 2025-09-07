const express = require('express');
const { body } = require('express-validator');
const {
  getInteractions,
  getInteraction,
  createInteraction,
  updateInteraction,
  deleteInteraction,
  getLeadInteractions,
  getUpcomingTasks,
  getOverdueTasks,
  getInteractionStats
} = require('../controllers/interactionController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validation');

const router = express.Router();

// Validation rules
const createInteractionValidation = [
  body('lead')
    .isMongoId()
    .withMessage('Valid lead ID is required'),
  body('type')
    .isIn(['Call', 'Email', 'Meeting', 'SMS', 'WhatsApp', 'Note', 'Task', 'Follow-up', 'Demo', 'Proposal', 'Other'])
    .withMessage('Invalid interaction type'),
  body('subject')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Subject must be between 3 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('outcome')
    .isIn(['Successful', 'No Response', 'Interested', 'Not Interested', 'Callback Requested', 'Meeting Scheduled', 'Information Sent', 'Follow-up Required', 'Closed', 'Other'])
    .withMessage('Invalid outcome'),
  body('duration')
    .optional()
    .isNumeric()
    .withMessage('Duration must be a number'),
  body('scheduledAt')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be a valid date'),
  body('completedAt')
    .optional()
    .isISO8601()
    .withMessage('Completed date must be a valid date'),
  body('nextActionDate')
    .optional()
    .isISO8601()
    .withMessage('Next action date must be a valid date'),
  body('priority')
    .optional()
    .isIn(['High', 'Medium', 'Low'])
    .withMessage('Invalid priority level'),
  body('isCompleted')
    .optional()
    .isBoolean()
    .withMessage('isCompleted must be a boolean value')
];

const updateInteractionValidation = [
  body('type')
    .optional()
    .isIn(['Call', 'Email', 'Meeting', 'SMS', 'WhatsApp', 'Note', 'Task', 'Follow-up', 'Demo', 'Proposal', 'Other'])
    .withMessage('Invalid interaction type'),
  body('subject')
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Subject must be between 3 and 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('outcome')
    .optional()
    .isIn(['Successful', 'No Response', 'Interested', 'Not Interested', 'Callback Requested', 'Meeting Scheduled', 'Information Sent', 'Follow-up Required', 'Closed', 'Other'])
    .withMessage('Invalid outcome'),
  body('duration')
    .optional()
    .isNumeric()
    .withMessage('Duration must be a number'),
  body('scheduledAt')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be a valid date'),
  body('completedAt')
    .optional()
    .isISO8601()
    .withMessage('Completed date must be a valid date'),
  body('nextActionDate')
    .optional()
    .isISO8601()
    .withMessage('Next action date must be a valid date'),
  body('priority')
    .optional()
    .isIn(['High', 'Medium', 'Low'])
    .withMessage('Invalid priority level'),
  body('isCompleted')
    .optional()
    .isBoolean()
    .withMessage('isCompleted must be a boolean value')
];

// All routes require authentication
router.use(protect);

// Routes accessible by all authenticated users
router.get('/', getInteractions);
router.get('/stats', getInteractionStats);
router.get('/upcoming', getUpcomingTasks);
router.get('/overdue', getOverdueTasks);
router.get('/lead/:leadId', getLeadInteractions);
router.get('/:id', getInteraction);
router.post('/', createInteractionValidation, validateRequest, createInteraction);
router.put('/:id', updateInteractionValidation, validateRequest, updateInteraction);
router.delete('/:id', deleteInteraction);

module.exports = router;


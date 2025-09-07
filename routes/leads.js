const express = require('express');
const { body } = require('express-validator');
const {
  getLeads,
  getLead,
  createLead,
  updateLead,
  deleteLead,
  bulkAssignLeads,
  getLeadStats,
  getOverdueLeads
} = require('../controllers/leadController');
const { protect, hasMinimumRole } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validation');

const router = express.Router();

// Validation rules
const createLeadValidation = [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .optional()
    .matches(/^\+?[\d\s-()]+$/)
    .withMessage('Please provide a valid phone number'),
  body('company')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Company name cannot exceed 100 characters'),
  body('source')
    .isIn(['Website', 'Social Media', 'Email Campaign', 'Cold Call', 'Referral', 'Trade Show', 'Advertisement', 'Direct Mail', 'Partner', 'Other'])
    .withMessage('Invalid lead source'),
  body('status')
    .optional()
    .isIn(['New', 'Contacted', 'Qualified', 'Negotiation', 'Closed Won', 'Closed Lost'])
    .withMessage('Invalid lead status'),
  body('priority')
    .optional()
    .isIn(['Hot', 'Warm', 'Cold'])
    .withMessage('Invalid priority level'),
  body('budget')
    .optional()
    .isNumeric()
    .withMessage('Budget must be a number'),
  body('expectedCloseDate')
    .optional()
    .isISO8601()
    .withMessage('Expected close date must be a valid date'),
  body('assignedTo')
    .optional()
    .isMongoId()
    .withMessage('Invalid assigned user ID')
];

const updateLeadValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .optional()
    .matches(/^\+?[\d\s-()]+$/)
    .withMessage('Please provide a valid phone number'),
  body('company')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Company name cannot exceed 100 characters'),
  body('source')
    .optional()
    .isIn(['Website', 'Social Media', 'Email Campaign', 'Cold Call', 'Referral', 'Trade Show', 'Advertisement', 'Direct Mail', 'Partner', 'Other'])
    .withMessage('Invalid lead source'),
  body('status')
    .optional()
    .isIn(['New', 'Contacted', 'Qualified', 'Negotiation', 'Closed Won', 'Closed Lost'])
    .withMessage('Invalid lead status'),
  body('priority')
    .optional()
    .isIn(['Hot', 'Warm', 'Cold'])
    .withMessage('Invalid priority level'),
  body('budget')
    .optional()
    .isNumeric()
    .withMessage('Budget must be a number'),
  body('expectedCloseDate')
    .optional()
    .isISO8601()
    .withMessage('Expected close date must be a valid date'),
  body('assignedTo')
    .optional()
    .isMongoId()
    .withMessage('Invalid assigned user ID')
];

const bulkAssignValidation = [
  body('leadIds')
    .isArray({ min: 1 })
    .withMessage('Lead IDs array is required and must not be empty'),
  body('leadIds.*')
    .isMongoId()
    .withMessage('Invalid lead ID'),
  body('assignedTo')
    .isMongoId()
    .withMessage('Invalid assigned user ID')
];

// All routes require authentication
router.use(protect);

// Routes accessible by all authenticated users
router.get('/', getLeads);
router.get('/stats', getLeadStats);
router.get('/overdue', getOverdueLeads);
router.get('/:id', getLead);
router.post('/', createLeadValidation, validateRequest, createLead);
router.put('/:id', updateLeadValidation, validateRequest, updateLead);

// Routes accessible by Admin and Sales Manager only
router.delete('/:id', hasMinimumRole('Sales Manager'), deleteLead);
router.put('/bulk-assign', hasMinimumRole('Sales Manager'), bulkAssignValidation, validateRequest, bulkAssignLeads);

module.exports = router;


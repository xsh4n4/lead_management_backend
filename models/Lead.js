const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email'
    ]
  },
  phone: {
    type: String,
    trim: true,
    match: [/^\+?[\d\s-()]+$/, 'Please enter a valid phone number']
  },
  company: {
    type: String,
    trim: true,
    maxlength: [100, 'Company name cannot exceed 100 characters']
  },
  jobTitle: {
    type: String,
    trim: true,
    maxlength: [100, 'Job title cannot exceed 100 characters']
  },
  
  // Lead Source and Classification
  source: {
    type: String,
    enum: [
      'Website',
      'Social Media',
      'Email Campaign',
      'Cold Call',
      'Referral',
      'Trade Show',
      'Advertisement',
      'Direct Mail',
      'Partner',
      'Other'
    ],
    required: [true, 'Lead source is required']
  },
  sourceDetails: {
    type: String,
    trim: true,
    maxlength: [200, 'Source details cannot exceed 200 characters']
  },
  
  // Lead Status Pipeline
  status: {
    type: String,
    enum: ['New', 'Contacted', 'Qualified', 'Negotiation', 'Closed Won', 'Closed Lost'],
    default: 'New',
    required: true
  },
  
  // Lead Scoring and Priority
  score: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  priority: {
    type: String,
    enum: ['Hot', 'Warm', 'Cold'],
    default: 'Cold'
  },
  
  // Assignment and Ownership
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Lead must be assigned to a user']
  },
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedAt: {
    type: Date,
    default: Date.now
  },
  
  // Lead Details
  budget: {
    type: Number,
    min: 0
  },
  expectedCloseDate: {
    type: Date
  },
  industry: {
    type: String,
    trim: true,
    maxlength: [100, 'Industry cannot exceed 100 characters']
  },
  companySize: {
    type: String,
    enum: ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+']
  },
  
  // Communication and Notes
  notes: {
    type: String,
    trim: true,
    maxlength: [2000, 'Notes cannot exceed 2000 characters']
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  
  // Interaction Tracking
  lastContactDate: {
    type: Date
  },
  nextFollowUpDate: {
    type: Date
  },
  interactionCount: {
    type: Number,
    default: 0
  },
  
  // Conversion Tracking
  convertedAt: {
    type: Date
  },
  conversionValue: {
    type: Number,
    min: 0
  },
  lostReason: {
    type: String,
    trim: true,
    maxlength: [200, 'Lost reason cannot exceed 200 characters']
  },
  
  // Additional Information
  website: {
    type: String,
    trim: true,
    match: [/^https?:\/\/.+/, 'Please enter a valid website URL']
  },
  address: {
    street: String,
    city: String,
    state: String,
    zipCode: String,
    country: String
  },
  
  // System Fields
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes for better query performance
leadSchema.index({ email: 1 });
leadSchema.index({ assignedTo: 1 });
leadSchema.index({ status: 1 });
leadSchema.index({ source: 1 });
leadSchema.index({ priority: 1 });
leadSchema.index({ score: -1 });
leadSchema.index({ createdAt: -1 });
leadSchema.index({ expectedCloseDate: 1 });
leadSchema.index({ nextFollowUpDate: 1 });

// Compound indexes
leadSchema.index({ assignedTo: 1, status: 1 });
leadSchema.index({ status: 1, priority: 1 });
leadSchema.index({ firstName: 'text', lastName: 'text', email: 'text', company: 'text' });

// Virtual for full name
leadSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for days since creation
leadSchema.virtual('daysSinceCreated').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Virtual for days until expected close
leadSchema.virtual('daysUntilExpectedClose').get(function() {
  if (!this.expectedCloseDate) return null;
  return Math.floor((this.expectedCloseDate - Date.now()) / (1000 * 60 * 60 * 24));
});

// Instance method to update lead score
leadSchema.methods.updateScore = function() {
  let score = 0;
  
  // Base score factors
  if (this.email) score += 10;
  if (this.phone) score += 10;
  if (this.company) score += 15;
  if (this.jobTitle) score += 10;
  if (this.budget && this.budget > 0) score += 20;
  
  // Interaction-based scoring
  score += Math.min(this.interactionCount * 5, 25);
  
  // Source-based scoring
  const sourceScores = {
    'Referral': 20,
    'Website': 15,
    'Trade Show': 15,
    'Partner': 15,
    'Email Campaign': 10,
    'Social Media': 10,
    'Advertisement': 8,
    'Cold Call': 5,
    'Direct Mail': 5,
    'Other': 5
  };
  score += sourceScores[this.source] || 5;
  
  // Ensure score is within bounds
  this.score = Math.min(Math.max(score, 0), 100);
  
  // Update priority based on score
  if (this.score >= 70) {
    this.priority = 'Hot';
  } else if (this.score >= 40) {
    this.priority = 'Warm';
  } else {
    this.priority = 'Cold';
  }
  
  return this.score;
};

// Instance method to check if lead is overdue for follow-up
leadSchema.methods.isOverdueForFollowUp = function() {
  if (!this.nextFollowUpDate) return false;
  return this.nextFollowUpDate < new Date();
};

// Pre-save middleware to update score
leadSchema.pre('save', function(next) {
  if (this.isNew || this.isModified(['email', 'phone', 'company', 'jobTitle', 'budget', 'source', 'interactionCount'])) {
    this.updateScore();
  }
  next();
});

// Ensure virtual fields are serialized
leadSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    return ret;
  }
});

module.exports = mongoose.model('Lead', leadSchema);


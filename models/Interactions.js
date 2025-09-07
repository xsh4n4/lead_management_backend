const mongoose = require('mongoose');

const interactionSchema = new mongoose.Schema({
  lead: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lead',
    required: [true, 'Lead reference is required']
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  type: {
    type: String,
    enum: [
      'Call',
      'Email',
      'Meeting',
      'SMS',
      'WhatsApp',
      'Note',
      'Task',
      'Follow-up',
      'Demo',
      'Proposal',
      'Other'
    ],
    required: [true, 'Interaction type is required']
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
    maxlength: [200, 'Subject cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  outcome: {
    type: String,
    enum: [
      'Successful',
      'No Response',
      'Interested',
      'Not Interested',
      'Callback Requested',
      'Meeting Scheduled',
      'Information Sent',
      'Follow-up Required',
      'Closed',
      'Other'
    ],
    required: [true, 'Outcome is required']
  },
  duration: {
    type: Number, // Duration in minutes
    min: 0
  },
  scheduledAt: {
    type: Date
  },
  completedAt: {
    type: Date,
    default: Date.now
  },
  nextAction: {
    type: String,
    trim: true,
    maxlength: [500, 'Next action cannot exceed 500 characters']
  },
  nextActionDate: {
    type: Date
  },
  priority: {
    type: String,
    enum: ['High', 'Medium', 'Low'],
    default: 'Medium'
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [50, 'Tag cannot exceed 50 characters']
  }],
  attachments: [{
    filename: String,
    originalName: String,
    mimeType: String,
    size: Number,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isCompleted: {
    type: Boolean,
    default: true
  },
  isReminder: {
    type: Boolean,
    default: false
  },
  reminderSent: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for better query performance
interactionSchema.index({ lead: 1 });
interactionSchema.index({ user: 1 });
interactionSchema.index({ type: 1 });
interactionSchema.index({ outcome: 1 });
interactionSchema.index({ scheduledAt: 1 });
interactionSchema.index({ completedAt: -1 });
interactionSchema.index({ nextActionDate: 1 });
interactionSchema.index({ isCompleted: 1 });

// Compound indexes
interactionSchema.index({ lead: 1, completedAt: -1 });
interactionSchema.index({ user: 1, completedAt: -1 });
interactionSchema.index({ nextActionDate: 1, isCompleted: 1 });

// Virtual for formatted duration
interactionSchema.virtual('formattedDuration').get(function() {
  if (!this.duration) return null;
  
  const hours = Math.floor(this.duration / 60);
  const minutes = this.duration % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
});

// Instance method to check if interaction is overdue
interactionSchema.methods.isOverdue = function() {
  if (!this.nextActionDate || this.isCompleted) return false;
  return this.nextActionDate < new Date();
};

// Static method to get interaction statistics
interactionSchema.statics.getStats = async function(userId, dateRange) {
  const matchStage = { user: mongoose.Types.ObjectId(userId) };
  
  if (dateRange && dateRange.start && dateRange.end) {
    matchStage.completedAt = {
      $gte: new Date(dateRange.start),
      $lte: new Date(dateRange.end)
    };
  }
  
  return await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: '$type',
        count: { $sum: 1 },
        totalDuration: { $sum: '$duration' },
        avgDuration: { $avg: '$duration' }
      }
    },
    { $sort: { count: -1 } }
  ]);
};

// Pre-save middleware to update lead's interaction count and last contact date
interactionSchema.pre('save', async function(next) {
  if (this.isNew && this.isCompleted) {
    try {
      const Lead = mongoose.model('Lead');
      await Lead.findByIdAndUpdate(this.lead, {
        $inc: { interactionCount: 1 },
        lastContactDate: this.completedAt
      });
    } catch (error) {
      console.error('Error updating lead interaction count:', error);
    }
  }
  next();
});

// Post-save middleware to update lead's next follow-up date
interactionSchema.post('save', async function() {
  if (this.nextActionDate && !this.isCompleted) {
    try {
      const Lead = mongoose.model('Lead');
      const lead = await Lead.findById(this.lead);
      
      if (!lead.nextFollowUpDate || this.nextActionDate < lead.nextFollowUpDate) {
        lead.nextFollowUpDate = this.nextActionDate;
        await lead.save();
      }
    } catch (error) {
      console.error('Error updating lead next follow-up date:', error);
    }
  }
});

// Ensure virtual fields are serialized
interactionSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    return ret;
  }
});

module.exports = mongoose.model('Interaction', interactionSchema);


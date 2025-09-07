const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const User = require('../models/User');
const mongoose = require('mongoose');

// @desc    Get all leads
// @route   GET /api/leads
// @access  Private
const getLeads = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter based on user role
    let filter = {};
    
    // Sales Executive can only see their assigned leads
    if (req.user.role === 'Sales Executive') {
      filter.assignedTo = req.user.id;
    }
    
    // Apply query filters
    if (req.query.status) {
      filter.status = req.query.status;
    }
    
    if (req.query.source) {
      filter.source = req.query.source;
    }
    
    if (req.query.priority) {
      filter.priority = req.query.priority;
    }
    
    if (req.query.assignedTo) {
      filter.assignedTo = req.query.assignedTo;
    }
    
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }
    
    // Date range filters
    if (req.query.createdFrom || req.query.createdTo) {
      filter.createdAt = {};
      if (req.query.createdFrom) {
        filter.createdAt.$gte = new Date(req.query.createdFrom);
      }
      if (req.query.createdTo) {
        filter.createdAt.$lte = new Date(req.query.createdTo);
      }
    }
    
    if (req.query.expectedCloseFrom || req.query.expectedCloseTo) {
      filter.expectedCloseDate = {};
      if (req.query.expectedCloseFrom) {
        filter.expectedCloseDate.$gte = new Date(req.query.expectedCloseFrom);
      }
      if (req.query.expectedCloseTo) {
        filter.expectedCloseDate.$lte = new Date(req.query.expectedCloseTo);
      }
    }
    
    // Search functionality
    if (req.query.search) {
      filter.$or = [
        { firstName: { $regex: req.query.search, $options: 'i' } },
        { lastName: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
        { company: { $regex: req.query.search, $options: 'i' } },
        { phone: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    // Sort options
    let sort = {};
    if (req.query.sortBy) {
      const sortField = req.query.sortBy;
      const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
      sort[sortField] = sortOrder;
    } else {
      sort = { createdAt: -1 }; // Default sort by newest first
    }

    const leads = await Lead.find(filter)
      .populate('assignedTo', 'firstName lastName email role')
      .populate('createdBy', 'firstName lastName email')
      .sort(sort)
      .skip(skip)
      .limit(limit);

    const total = await Lead.countDocuments(filter);

    res.json({
      success: true,
      data: {
        leads,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get leads error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get single lead
// @route   GET /api/leads/:id
// @access  Private
const getLead = async (req, res) => {
  try {
    let filter = { _id: req.params.id };
    
    // Sales Executive can only see their assigned leads
    if (req.user.role === 'Sales Executive') {
      filter.assignedTo = req.user.id;
    }

    const lead = await Lead.findOne(filter)
      .populate('assignedTo', 'firstName lastName email role phone')
      .populate('createdBy', 'firstName lastName email')
      .populate('assignedBy', 'firstName lastName email');

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Get recent interactions
    const interactions = await Interaction.find({ lead: lead._id })
      .populate('user', 'firstName lastName email')
      .sort({ completedAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        lead,
        interactions
      }
    });
  } catch (error) {
    console.error('Get lead error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Create new lead
// @route   POST /api/leads
// @access  Private
const createLead = async (req, res) => {
  try {
    const leadData = {
      ...req.body,
      createdBy: req.user.id,
      assignedTo: req.body.assignedTo || req.user.id
    };

    // If assigning to someone else, record who assigned it
    if (req.body.assignedTo && req.body.assignedTo !== req.user.id) {
      leadData.assignedBy = req.user.id;
    }

    const lead = await Lead.create(leadData);

    const populatedLead = await Lead.findById(lead._id)
      .populate('assignedTo', 'firstName lastName email role')
      .populate('createdBy', 'firstName lastName email');

    res.status(201).json({
      success: true,
      message: 'Lead created successfully',
      data: populatedLead
    });
  } catch (error) {
    console.error('Create lead error:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return res.status(400).json({
        message: 'Validation failed',
        errors
      });
    }
    
    res.status(500).json({ 
      message: 'Server error during lead creation',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Update lead
// @route   PUT /api/leads/:id
// @access  Private
const updateLead = async (req, res) => {
  try {
    let filter = { _id: req.params.id };
    
    // Sales Executive can only update their assigned leads
    if (req.user.role === 'Sales Executive') {
      filter.assignedTo = req.user.id;
    }

    const lead = await Lead.findOne(filter);

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found or not authorized' });
    }

    // Track assignment changes
    if (req.body.assignedTo && req.body.assignedTo !== lead.assignedTo.toString()) {
      req.body.assignedBy = req.user.id;
      req.body.assignedAt = new Date();
    }

    // Update lead
    const updatedLead = await Lead.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('assignedTo', 'firstName lastName email role')
      .populate('createdBy', 'firstName lastName email');

    res.json({
      success: true,
      message: 'Lead updated successfully',
      data: updatedLead
    });
  } catch (error) {
    console.error('Update lead error:', error);
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return res.status(400).json({
        message: 'Validation failed',
        errors
      });
    }
    
    res.status(500).json({ 
      message: 'Server error during lead update',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Delete lead
// @route   DELETE /api/leads/:id
// @access  Private (Admin, Sales Manager)
const deleteLead = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Delete associated interactions
    await Interaction.deleteMany({ lead: req.params.id });

    // Delete lead
    await Lead.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Lead and associated data deleted successfully'
    });
  } catch (error) {
    console.error('Delete lead error:', error);
    res.status(500).json({ 
      message: 'Server error during lead deletion',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Bulk assign leads
// @route   PUT /api/leads/bulk-assign
// @access  Private (Admin, Sales Manager)
const bulkAssignLeads = async (req, res) => {
  try {
    const { leadIds, assignedTo } = req.body;

    if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ message: 'Lead IDs array is required' });
    }

    if (!assignedTo) {
      return res.status(400).json({ message: 'Assigned user ID is required' });
    }

    // Verify the assigned user exists
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser) {
      return res.status(404).json({ message: 'Assigned user not found' });
    }

    // Update leads
    const result = await Lead.updateMany(
      { _id: { $in: leadIds } },
      {
        assignedTo,
        assignedBy: req.user.id,
        assignedAt: new Date()
      }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} leads assigned successfully`,
      data: {
        modifiedCount: result.modifiedCount,
        assignedTo: assignedUser.fullName
      }
    });
  } catch (error) {
    console.error('Bulk assign leads error:', error);
    res.status(500).json({ 
      message: 'Server error during bulk assignment',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get lead statistics
// @route   GET /api/leads/stats
// @access  Private
const getLeadStats = async (req, res) => {
  try {
    let matchStage = {};
    
    // Sales Executive can only see their assigned leads stats
    if (req.user.role === 'Sales Executive') {
      matchStage.assignedTo = mongoose.Types.ObjectId(req.user.id);
    }

    // Date range filter
    if (req.query.dateFrom || req.query.dateTo) {
      matchStage.createdAt = {};
      if (req.query.dateFrom) {
        matchStage.createdAt.$gte = new Date(req.query.dateFrom);
      }
      if (req.query.dateTo) {
        matchStage.createdAt.$lte = new Date(req.query.dateTo);
      }
    }

    const stats = await Lead.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          newLeads: { $sum: { $cond: [{ $eq: ['$status', 'New'] }, 1, 0] } },
          contactedLeads: { $sum: { $cond: [{ $eq: ['$status', 'Contacted'] }, 1, 0] } },
          qualifiedLeads: { $sum: { $cond: [{ $eq: ['$status', 'Qualified'] }, 1, 0] } },
          negotiationLeads: { $sum: { $cond: [{ $eq: ['$status', 'Negotiation'] }, 1, 0] } },
          closedWonLeads: { $sum: { $cond: [{ $eq: ['$status', 'Closed Won'] }, 1, 0] } },
          closedLostLeads: { $sum: { $cond: [{ $eq: ['$status', 'Closed Lost'] }, 1, 0] } },
          hotLeads: { $sum: { $cond: [{ $eq: ['$priority', 'Hot'] }, 1, 0] } },
          warmLeads: { $sum: { $cond: [{ $eq: ['$priority', 'Warm'] }, 1, 0] } },
          coldLeads: { $sum: { $cond: [{ $eq: ['$priority', 'Cold'] }, 1, 0] } },
          avgScore: { $avg: '$score' },
          totalValue: { $sum: '$conversionValue' }
        }
      }
    ]);

    // Get source statistics
    const sourceStats = await Lead.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$source',
          count: { $sum: 1 },
          converted: { $sum: { $cond: [{ $eq: ['$status', 'Closed Won'] }, 1, 0] } }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // Get conversion rate
    const totalLeads = stats[0]?.totalLeads || 0;
    const convertedLeads = stats[0]?.closedWonLeads || 0;
    const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads * 100).toFixed(2) : 0;

    res.json({
      success: true,
      data: {
        overview: stats[0] || {},
        conversionRate: parseFloat(conversionRate),
        sourceStats
      }
    });
  } catch (error) {
    console.error('Get lead stats error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get overdue leads
// @route   GET /api/leads/overdue
// @access  Private
const getOverdueLeads = async (req, res) => {
  try {
    let filter = {
      nextFollowUpDate: { $lt: new Date() },
      status: { $nin: ['Closed Won', 'Closed Lost'] }
    };
    
    // Sales Executive can only see their assigned leads
    if (req.user.role === 'Sales Executive') {
      filter.assignedTo = req.user.id;
    }

    const overdueLeads = await Lead.find(filter)
      .populate('assignedTo', 'firstName lastName email')
      .sort({ nextFollowUpDate: 1 })
      .limit(50);

    res.json({
      success: true,
      data: overdueLeads
    });
  } catch (error) {
    console.error('Get overdue leads error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

module.exports = {
  getLeads,
  getLead,
  createLead,
  updateLead,
  deleteLead,
  bulkAssignLeads,
  getLeadStats,
  getOverdueLeads
};


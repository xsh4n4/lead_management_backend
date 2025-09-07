const Interaction = require('../models/Interaction');
const Lead = require('../models/Lead');

// @desc    Get all interactions
// @route   GET /api/interactions
// @access  Private
const getInteractions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter
    let filter = {};
    
    // Sales Executive can only see interactions for their assigned leads
    if (req.user.role === 'Sales Executive') {
      const userLeads = await Lead.find({ assignedTo: req.user.id }).select('_id');
      const leadIds = userLeads.map(lead => lead._id);
      filter.lead = { $in: leadIds };
    }
    
    if (req.query.lead) {
      filter.lead = req.query.lead;
    }
    
    if (req.query.user) {
      filter.user = req.query.user;
    }
    
    if (req.query.type) {
      filter.type = req.query.type;
    }
    
    if (req.query.outcome) {
      filter.outcome = req.query.outcome;
    }
    
    if (req.query.isCompleted !== undefined) {
      filter.isCompleted = req.query.isCompleted === 'true';
    }
    
    // Date range filters
    if (req.query.dateFrom || req.query.dateTo) {
      filter.completedAt = {};
      if (req.query.dateFrom) {
        filter.completedAt.$gte = new Date(req.query.dateFrom);
      }
      if (req.query.dateTo) {
        filter.completedAt.$lte = new Date(req.query.dateTo);
      }
    }

    const interactions = await Interaction.find(filter)
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email')
      .sort({ completedAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Interaction.countDocuments(filter);

    res.json({
      success: true,
      data: {
        interactions,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Get interactions error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get single interaction
// @route   GET /api/interactions/:id
// @access  Private
const getInteraction = async (req, res) => {
  try {
    const interaction = await Interaction.findById(req.params.id)
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email');

    if (!interaction) {
      return res.status(404).json({ message: 'Interaction not found' });
    }

    // Check if user can access this interaction
    if (req.user.role === 'Sales Executive') {
      const lead = await Lead.findById(interaction.lead._id);
      if (lead.assignedTo.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to access this interaction' });
      }
    }

    res.json({
      success: true,
      data: interaction
    });
  } catch (error) {
    console.error('Get interaction error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Create new interaction
// @route   POST /api/interactions
// @access  Private
const createInteraction = async (req, res) => {
  try {
    // Verify lead exists and user has access
    const lead = await Lead.findById(req.body.lead);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check if user can create interaction for this lead
    if (req.user.role === 'Sales Executive' && lead.assignedTo.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to create interaction for this lead' });
    }

    const interactionData = {
      ...req.body,
      user: req.user.id
    };

    const interaction = await Interaction.create(interactionData);

    const populatedInteraction = await Interaction.findById(interaction._id)
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email');

    res.status(201).json({
      success: true,
      message: 'Interaction created successfully',
      data: populatedInteraction
    });
  } catch (error) {
    console.error('Create interaction error:', error);
    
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
      message: 'Server error during interaction creation',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Update interaction
// @route   PUT /api/interactions/:id
// @access  Private
const updateInteraction = async (req, res) => {
  try {
    const interaction = await Interaction.findById(req.params.id);

    if (!interaction) {
      return res.status(404).json({ message: 'Interaction not found' });
    }

    // Check if user can update this interaction
    if (req.user.role === 'Sales Executive') {
      const lead = await Lead.findById(interaction.lead);
      if (lead.assignedTo.toString() !== req.user.id && interaction.user.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to update this interaction' });
      }
    }

    const updatedInteraction = await Interaction.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email');

    res.json({
      success: true,
      message: 'Interaction updated successfully',
      data: updatedInteraction
    });
  } catch (error) {
    console.error('Update interaction error:', error);
    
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
      message: 'Server error during interaction update',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Delete interaction
// @route   DELETE /api/interactions/:id
// @access  Private
const deleteInteraction = async (req, res) => {
  try {
    const interaction = await Interaction.findById(req.params.id);

    if (!interaction) {
      return res.status(404).json({ message: 'Interaction not found' });
    }

    // Check if user can delete this interaction
    if (req.user.role === 'Sales Executive') {
      const lead = await Lead.findById(interaction.lead);
      if (lead.assignedTo.toString() !== req.user.id && interaction.user.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to delete this interaction' });
      }
    }

    await Interaction.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Interaction deleted successfully'
    });
  } catch (error) {
    console.error('Delete interaction error:', error);
    res.status(500).json({ 
      message: 'Server error during interaction deletion',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get interactions for a specific lead
// @route   GET /api/interactions/lead/:leadId
// @access  Private
const getLeadInteractions = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.leadId);
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    // Check if user can access this lead's interactions
    if (req.user.role === 'Sales Executive' && lead.assignedTo.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to access this lead\'s interactions' });
    }

    const interactions = await Interaction.find({ lead: req.params.leadId })
      .populate('user', 'firstName lastName email')
      .sort({ completedAt: -1 });

    res.json({
      success: true,
      data: interactions
    });
  } catch (error) {
    console.error('Get lead interactions error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get upcoming tasks/follow-ups
// @route   GET /api/interactions/upcoming
// @access  Private
const getUpcomingTasks = async (req, res) => {
  try {
    let filter = {
      nextActionDate: { $gte: new Date() },
      isCompleted: false
    };

    // Sales Executive can only see tasks for their assigned leads
    if (req.user.role === 'Sales Executive') {
      const userLeads = await Lead.find({ assignedTo: req.user.id }).select('_id');
      const leadIds = userLeads.map(lead => lead._id);
      filter.lead = { $in: leadIds };
    }

    const upcomingTasks = await Interaction.find(filter)
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email')
      .sort({ nextActionDate: 1 })
      .limit(50);

    res.json({
      success: true,
      data: upcomingTasks
    });
  } catch (error) {
    console.error('Get upcoming tasks error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get overdue tasks
// @route   GET /api/interactions/overdue
// @access  Private
const getOverdueTasks = async (req, res) => {
  try {
    let filter = {
      nextActionDate: { $lt: new Date() },
      isCompleted: false
    };

    // Sales Executive can only see tasks for their assigned leads
    if (req.user.role === 'Sales Executive') {
      const userLeads = await Lead.find({ assignedTo: req.user.id }).select('_id');
      const leadIds = userLeads.map(lead => lead._id);
      filter.lead = { $in: leadIds };
    }

    const overdueTasks = await Interaction.find(filter)
      .populate('lead', 'firstName lastName email company status')
      .populate('user', 'firstName lastName email')
      .sort({ nextActionDate: 1 })
      .limit(50);

    res.json({
      success: true,
      data: overdueTasks
    });
  } catch (error) {
    console.error('Get overdue tasks error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get interaction statistics
// @route   GET /api/interactions/stats
// @access  Private
const getInteractionStats = async (req, res) => {
  try {
    let matchStage = {};
    
    // Sales Executive can only see stats for their assigned leads
    if (req.user.role === 'Sales Executive') {
      const userLeads = await Lead.find({ assignedTo: req.user.id }).select('_id');
      const leadIds = userLeads.map(lead => lead._id);
      matchStage.lead = { $in: leadIds };
    }

    // Date range filter
    if (req.query.dateFrom || req.query.dateTo) {
      matchStage.completedAt = {};
      if (req.query.dateFrom) {
        matchStage.completedAt.$gte = new Date(req.query.dateFrom);
      }
      if (req.query.dateTo) {
        matchStage.completedAt.$lte = new Date(req.query.dateTo);
      }
    }

    const stats = await Interaction.aggregate([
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

    // Get outcome statistics
    const outcomeStats = await Interaction.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$outcome',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      data: {
        typeStats: stats,
        outcomeStats
      }
    });
  } catch (error) {
    console.error('Get interaction stats error:', error);
    res.status(500).json({ 
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

module.exports = {
  getInteractions,
  getInteraction,
  createInteraction,
  updateInteraction,
  deleteInteraction,
  getLeadInteractions,
  getUpcomingTasks,
  getOverdueTasks,
  getInteractionStats
};


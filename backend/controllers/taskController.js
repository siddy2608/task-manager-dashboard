const Task = require('../models/Task');

// POST /api/v1/tasks - create a new task
const createTask = async (req, res) => {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    const task = await Task.create({
      title,
      description,
      status,
      priority,
      dueDate,
      user: req.user.id, // attach task to logged-in user
    });

    res.status(201).json({
      success: true,
      message: 'Task created',
      data: task,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Failed to create task',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
};

// GET /api/v1/tasks - get tasks (own tasks for users, all tasks for admins)
const getTasks = async (req, res) => {
  try {
    let query = {};

    // non-admin users can only see their own tasks
    if (req.user.role !== 'admin') {
      query.user = req.user.id;
    }

    // optional filters
    if (req.query.status) query.status = req.query.status;
    if (req.query.priority) query.priority = req.query.priority;

    // full-text search across title + description
    const searchTerm = (req.query.q || '').trim();
    if (searchTerm) {
      query.$text = { $search: searchTerm };
    }

    // pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    // sorting: when searching, rank by relevance; otherwise newest-first
    const sortBy = searchTerm
      ? { score: { $meta: 'textScore' } }
      : (req.query.sortBy || '-createdAt');

    const cursor = Task.find(query, searchTerm ? { score: { $meta: 'textScore' } } : {})
      .populate('user', 'name email')
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    const tasks = await cursor;

    const total = await Task.countDocuments(query);

    res.status(200).json({
      success: true,
      count: tasks.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      data: tasks,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tasks',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
};

// GET /api/v1/tasks/:id - get a single task
const getTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id).populate('user', 'name email');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // make sure the user owns this task (or is admin)
    if (task.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this task',
      });
    }

    res.status(200).json({ success: true, data: task });
  } catch (err) {
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.status(500).json({ success: false, message: 'Failed to fetch task' });
  }
};

// PUT /api/v1/tasks/:id - update a task
const updateTask = async (req, res) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // ownership check
    if (task.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You cannot update this task',
      });
    }

    // only update fields that were actually sent
    const { title, description, status, priority, dueDate } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;
    if (priority !== undefined) updates.priority = priority;
    if (dueDate !== undefined) updates.dueDate = dueDate;

    task = await Task.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('user', 'name email');

    res.status(200).json({
      success: true,
      message: 'Task updated',
      data: task,
    });
  } catch (err) {
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to update task',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
};

// DELETE /api/v1/tasks/:id - delete a task
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    if (task.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You cannot delete this task',
      });
    }

    await Task.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Task deleted',
      data: {},
    });
  } catch (err) {
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    res.status(500).json({ success: false, message: 'Failed to delete task' });
  }
};

module.exports = { createTask, getTasks, getTask, updateTask, deleteTask };

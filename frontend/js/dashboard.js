let currentFilter = 'all';
let currentSearch = '';
let editingTaskId = null;
let searchTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  // redirect to login if not authenticated
  if (!ApiService.isAuthenticated()) {
    window.location.href = '/';
    return;
  }

  setupUserInfo();
  setupEventListeners();
  loadTasks();
});

function setupUserInfo() {
  const user = ApiService.getUser();
  if (!user) return;

  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();
  document.getElementById('greeting-name').textContent = user.name.split(' ')[0];

  const roleEl = document.getElementById('user-role');
  roleEl.textContent = user.role;
  roleEl.className = 'badge badge-' + user.role;

  // admins get an Admin link in the navbar
  if (user.role === 'admin') {
    document.getElementById('nav-admin').classList.remove('hidden');
  }
}

function setupEventListeners() {
  // logout button
  document.getElementById('btn-logout').addEventListener('click', () => {
    ApiService.clearAuth();
    window.location.href = '/';
  });

  // new task button
  document.getElementById('btn-new-task').addEventListener('click', () => openTaskModal());

  // task form submit
  document.getElementById('task-form').addEventListener('submit', handleTaskSubmit);

  // modal close buttons
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);

  // close modal when clicking outside
  document.getElementById('task-modal-overlay').addEventListener('click', function(e) {
    if (e.target === this) closeModal();
  });

  // filter chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentFilter = chip.dataset.filter;
      loadTasks();
    });
  });

  // escape key closes modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // debounced search
  const searchInput = document.getElementById('search-input');
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      currentSearch = searchInput.value.trim();
      loadTasks();
    }, 250);
  });
}

// fetch and display tasks
async function loadTasks() {
  const container = document.getElementById('tasks-container');

  try {
    container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';

    const params = {};
    if (currentFilter !== 'all') {
      params.status = currentFilter;
    }
    if (currentSearch) {
      params.q = currentSearch;
    }

    const result = await ApiService.getTasks(params);
    const tasks = result.data;

    updateStats(tasks, result.total);
    renderTasks(tasks);
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Failed to load tasks</h3>
        <p>${err.message || 'Something went wrong'}</p>
        <button class="btn btn-primary" onclick="loadTasks()">Retry</button>
      </div>`;
    showToast(err.message || 'Could not load tasks', 'error');
  }
}

function updateStats(tasks, total) {
  const pending = tasks.filter(t => t.status === 'pending').length;
  const inProgress = tasks.filter(t => t.status === 'in-progress').length;
  const completed = tasks.filter(t => t.status === 'completed').length;

  document.getElementById('stat-total').textContent = total || tasks.length;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-progress').textContent = inProgress;
  document.getElementById('stat-completed').textContent = completed;
}

function renderTasks(tasks) {
  const container = document.getElementById('tasks-container');

  if (!tasks || tasks.length === 0) {
    const msg = currentSearch
      ? `No tasks match "${escapeHtml(currentSearch)}".`
      : 'Add a task to get started.';
    container.innerHTML = `
      <div class="empty-state">
        <h3>No tasks</h3>
        <p>${msg}</p>
        <button class="btn btn-primary" onclick="openTaskModal()">Add task</button>
      </div>`;
    return;
  }

  const now = Date.now();
  container.innerHTML = tasks.map(task => {
    const overdue = task.dueDate && task.status !== 'completed'
      && new Date(task.dueDate).getTime() < now;
    return `
      <div class="task-card ${overdue ? 'task-overdue' : ''}" data-id="${task._id}">
        <div class="task-card-header">
          <h3 class="task-card-title">${escapeHtml(task.title)}</h3>
          <div class="task-card-actions">
            <button class="btn btn-ghost btn-sm" onclick="openTaskModal('${task._id}')">Edit</button>
            <button class="btn btn-ghost btn-sm" onclick="handleDeleteTask('${task._id}')">Delete</button>
          </div>
        </div>
        ${task.description ? '<p class="task-card-description">' + escapeHtml(task.description) + '</p>' : ''}
        <div class="task-card-meta">
          <span class="task-badge status-${task.status}">${task.status}</span>
          <span class="task-badge priority-${task.priority}">${task.priority}</span>
          ${overdue ? '<span class="task-badge badge-overdue">Overdue</span>' : ''}
          ${task.dueDate ? '<span class="task-date">Due ' + new Date(task.dueDate).toLocaleDateString() + '</span>' : ''}
          <span class="task-date">${timeAgo(task.createdAt)}</span>
        </div>
      </div>`;
  }).join('');
}

// open modal for creating or editing a task
async function openTaskModal(taskId) {
  editingTaskId = taskId || null;
  const modal = document.getElementById('task-modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const form = document.getElementById('task-form');
  const submitBtn = document.getElementById('modal-submit');

  form.reset();

  if (taskId) {
    titleEl.textContent = 'Edit task';
    submitBtn.textContent = 'Save';

    try {
      const result = await ApiService.getTask(taskId);
      const task = result.data;
      document.getElementById('task-title').value = task.title;
      document.getElementById('task-description').value = task.description || '';
      document.getElementById('task-status').value = task.status;
      document.getElementById('task-priority').value = task.priority;
      if (task.dueDate) {
        document.getElementById('task-due-date').value = task.dueDate.split('T')[0];
      }
    } catch (err) {
      showToast('Could not load task details', 'error');
      return;
    }
  } else {
    titleEl.textContent = 'New task';
    submitBtn.textContent = 'Create';
  }

  modal.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('task-modal-overlay').classList.add('hidden');
  editingTaskId = null;
}

async function handleTaskSubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('modal-submit');
  const originalText = submitBtn.textContent;

  try {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span>';

    const taskData = {
      title: document.getElementById('task-title').value.trim(),
      description: document.getElementById('task-description').value.trim(),
      status: document.getElementById('task-status').value,
      priority: document.getElementById('task-priority').value,
    };

    const dueDate = document.getElementById('task-due-date').value;
    if (dueDate) taskData.dueDate = dueDate;

    if (editingTaskId) {
      await ApiService.updateTask(editingTaskId, taskData);
      showToast('Task updated', 'success');
    } else {
      await ApiService.createTask(taskData);
      showToast('Task created', 'success');
    }

    closeModal();
    await loadTasks();
  } catch (err) {
    let msg = err.message || 'Something went wrong';
    if (err.errors) {
      msg = err.errors.map(e => e.message).join(', ');
    }
    showToast(msg, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
}

async function handleDeleteTask(taskId) {
  if (!confirm('Delete this task? This cannot be undone.')) return;

  try {
    await ApiService.deleteTask(taskId);
    showToast('Task deleted', 'success');
    await loadTasks();
  } catch (err) {
    showToast(err.message || 'Failed to delete', 'error');
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now - date) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  if (diff < 604800) return Math.floor(diff / 86400) + 'd ago';
  return date.toLocaleDateString();
}

function showToast(message, type) {
  type = type || 'info';
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

window.openTaskModal = openTaskModal;
window.handleDeleteTask = handleDeleteTask;
window.loadTasks = loadTasks;

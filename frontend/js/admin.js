document.addEventListener('DOMContentLoaded', () => {
  if (!ApiService.isAuthenticated()) {
    window.location.href = '/';
    return;
  }

  const user = ApiService.getUser();
  if (!user || user.role !== 'admin') {
    // non-admins should never end up here
    window.location.href = '/dashboard.html';
    return;
  }

  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-avatar').textContent = user.name.charAt(0).toUpperCase();

  document.getElementById('btn-logout').addEventListener('click', () => {
    ApiService.clearAuth();
    window.location.href = '/';
  });

  loadUsers();
});

async function loadUsers() {
  const wrap = document.getElementById('user-table-wrap');
  try {
    const result = await ApiService.getAllUsers();
    const users = result.data || [];

    document.getElementById('stat-users').textContent = users.length;
    document.getElementById('stat-admins').textContent =
      users.filter(u => u.role === 'admin').length;

    if (!users.length) {
      wrap.innerHTML = '<div class="empty-state"><h3>No users</h3></div>';
      return;
    }

    wrap.innerHTML = `
      <table class="user-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          ${users.map(u => `
            <tr>
              <td>${escapeHtml(u.name)}</td>
              <td>${escapeHtml(u.email)}</td>
              <td><span class="badge badge-${u.role}">${u.role}</span></td>
              <td>${new Date(u.createdAt).toLocaleDateString()}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    wrap.innerHTML = `
      <div class="empty-state">
        <h3>Could not load users</h3>
        <p>${err.message || 'Something went wrong'}</p>
      </div>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

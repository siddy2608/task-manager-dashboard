document.addEventListener('DOMContentLoaded', () => {
  // if already logged in, go straight to dashboard
  if (ApiService.isAuthenticated()) {
    window.location.href = '/dashboard.html';
    return;
  }

  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const showRegisterLink = document.getElementById('show-register');
  const showLoginLink = document.getElementById('show-login');
  const loginSection = document.getElementById('login-section');
  const registerSection = document.getElementById('register-section');

  // toggle between login and register views
  showRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginSection.classList.add('hidden');
    registerSection.classList.remove('hidden');
  });

  showLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerSection.classList.add('hidden');
    loginSection.classList.remove('hidden');
  });

  // handle login
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = loginForm.querySelector('button[type="submit"]');
    const btnText = btn.innerHTML;

    try {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Signing in';

      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;

      const result = await ApiService.login(email, password);
      ApiService.setAuth(result.data.token, result.data.user);
      showToast('Signed in', 'success');

      setTimeout(() => {
        window.location.href = '/dashboard.html';
      }, 500);
    } catch (err) {
      showToast(err.message || 'Login failed', 'error');
      btn.disabled = false;
      btn.innerHTML = btnText;
    }
  });

  // handle registration
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = registerForm.querySelector('button[type="submit"]');
    const btnText = btn.innerHTML;

    try {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Creating account';

      const name = document.getElementById('register-name').value.trim();
      const email = document.getElementById('register-email').value.trim();
      const password = document.getElementById('register-password').value;
      const confirmPw = document.getElementById('register-confirm-password').value;
      const role = document.getElementById('register-role').value;

      if (password !== confirmPw) {
        throw { message: 'Passwords do not match' };
      }

      const result = await ApiService.register(name, email, password, role);
      ApiService.setAuth(result.data.token, result.data.user);
      showToast('Account created', 'success');

      setTimeout(() => {
        window.location.href = '/dashboard.html';
      }, 500);
    } catch (err) {
      let msg = err.message || 'Registration failed';
      if (err.errors) {
        msg = err.errors.map(e => e.message).join(', ');
      }
      showToast(msg, 'error');
      btn.disabled = false;
      btn.innerHTML = btnText;
    }
  });
});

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

  // auto-remove after 4 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

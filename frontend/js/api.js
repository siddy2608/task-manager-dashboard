const API_BASE = '/api/v1';

class ApiService {

  static getToken() {
    return localStorage.getItem('token');
  }

  static getUser() {
    const data = localStorage.getItem('user');
    return data ? JSON.parse(data) : null;
  }

  static setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  }

  static clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  static isAuthenticated() {
    const token = this.getToken();
    if (!token) return false;

    // decode the jwt payload and check expiry
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 > Date.now();
    } catch (e) {
      return false;
    }
  }

  static async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const token = this.getToken();

    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    // stringify body if it's an object
    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        // if we get 401, token probably expired - clear and redirect
        if (response.status === 401) {
          this.clearAuth();
          if (window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
            window.location.href = '/';
          }
        }
        throw { status: response.status, ...data };
      }

      return data;
    } catch (err) {
      if (err.status) throw err;
      throw { success: false, message: 'Network error - check your connection' };
    }
  }

  static async register(name, email, password, role = 'user') {
    return this.request('/auth/register', {
      method: 'POST',
      body: { name, email, password, role },
    });
  }

  static async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  }

  static async getProfile() {
    return this.request('/auth/me');
  }

  static async getAllUsers() {
    return this.request('/auth/users');
  }

  static async getTasks(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(qs ? `/tasks?${qs}` : '/tasks');
  }

  static async getTask(id) {
    return this.request(`/tasks/${id}`);
  }

  static async createTask(taskData) {
    return this.request('/tasks', {
      method: 'POST',
      body: taskData,
    });
  }

  static async updateTask(id, taskData) {
    return this.request(`/tasks/${id}`, {
      method: 'PUT',
      body: taskData,
    });
  }

  static async deleteTask(id) {
    return this.request(`/tasks/${id}`, {
      method: 'DELETE',
    });
  }
}

window.ApiService = ApiService;

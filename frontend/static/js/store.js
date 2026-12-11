const store = Vue.reactive({
    token: localStorage.getItem('tma_token') || null,
    user: JSON.parse(localStorage.getItem('tma_user') || 'null'),
    alert: null,
    alertTimer: null,

    get isLoggedIn() { return !!this.token; },
    get isAdmin()    { return this.user?.role === 'admin'; },
    get isStaff()    { return this.user?.role === 'staff'; },
    get isUser()     { return this.user?.role === 'user'; },

    login(token, user) {
        this.token = token;
        this.user  = user;
        localStorage.setItem('tma_token', token);
        localStorage.setItem('tma_user', JSON.stringify(user));
    },
    logout() {
        this.token = null;
        this.user  = null;
        localStorage.removeItem('tma_token');
        localStorage.removeItem('tma_user');
    },
    updateUser(user) {
        this.user = user;
        localStorage.setItem('tma_user', JSON.stringify(user));
    },
    showAlert(type, message) {
        this.alert = { type, message };
        if (this.alertTimer) clearTimeout(this.alertTimer);
        this.alertTimer = setTimeout(() => { this.alert = null; }, 4500);
    },
    async downloadExportFile(taskId) {
        const res = await api.get('/api/export/' + taskId + '/download', { responseType: 'blob' });
        const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `trek_booking_history_${taskId.slice(0, 8)}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    }
});

const api = axios.create({ baseURL: '' });

api.interceptors.request.use(config => {
    if (store.token) {
        config.headers.Authorization = 'Bearer ' + store.token;
    }
    return config;
});

api.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401 && store.token) {
            store.logout();
            store.showAlert('warning', 'Session expired. Please sign in again.');
            window.location.hash = '#/login';
        }
        return Promise.reject(error);
    }
);

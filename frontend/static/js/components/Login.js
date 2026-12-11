const Login = {
    template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-6 col-lg-5">
          <div class="card card-tma p-4 p-md-5">
            <div class="text-center mb-4">
              <div class="d-inline-flex align-items-center justify-content-center rounded-circle bg-beige border mb-3" style="width: 56px; height: 56px;">
                <i class="bi bi-compass text-brown fs-3"></i>
              </div>
              <h3 class="fw-bold text-black mb-1">Welcome Back</h3>
              <p class="text-muted-tma small mb-0">Sign in to manage expeditions and bookings</p>
            </div>

            <div v-if="error" class="alert alert-inline-error py-2 px-3 small mb-3">
              <i class="bi bi-exclamation-circle me-1"></i> {{ error }}
            </div>

            <form @submit.prevent="handleLogin">
              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Email or Username</label>
                <input v-model.trim="form.email" class="form-control" placeholder="Enter your email or username" required autofocus />
              </div>
              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Password</label>
                <input v-model="form.password" type="password" class="form-control" placeholder="••••••••" required />
              </div>
              <button :disabled="loading" class="btn btn-tma w-100 py-2 mt-2">
                <span v-if="loading" class="spinner-border spinner-border-sm me-1"></span>
                Sign In
              </button>
            </form>

            <div class="mt-4 pt-3 border-top text-center">
              <span class="small text-muted-tma">New to Trailhead? </span>
              <router-link to="/register" class="small fw-bold text-brown text-decoration-none">Register as Trekker</router-link>
            </div>

          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const routerInstance = VueRouter.useRouter();
        const form = Vue.reactive({ email: '', password: '' });
        const error = Vue.ref('');
        const loading = Vue.ref(false);

        const handleLogin = async () => {
            error.value = '';
            loading.value = true;
            try {
                const res = await api.post('/api/auth/login', form);
                store.login(res.data.token, res.data.user);
                store.showAlert('success', 'Welcome back, ' + res.data.user.full_name + '.');
                if (res.data.user.role === 'admin') routerInstance.push('/admin');
                else if (res.data.user.role === 'staff') routerInstance.push('/staff');
                else routerInstance.push('/dashboard');
            } catch (err) {
                error.value = err.response?.data?.error || 'Invalid login credentials.';
            } finally {
                loading.value = false;
            }
        };

        return { form, error, loading, handleLogin };
    }
};

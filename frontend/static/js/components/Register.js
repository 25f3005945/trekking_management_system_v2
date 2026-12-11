const Register = {
    template: `
    <div class="container py-5">
      <div class="row justify-content-center">
        <div class="col-md-7 col-lg-6">
          <div class="card card-tma p-4 p-md-5">
            <div class="text-center mb-4">
              <div class="d-inline-flex align-items-center justify-content-center rounded-circle bg-beige border mb-3" style="width: 56px; height: 56px;">
                <i class="bi bi-person-plus text-brown fs-3"></i>
              </div>
              <h3 class="fw-bold text-black mb-1">Join Trailhead</h3>
              <p class="text-muted-tma small mb-0">Create your Trekker account to explore and reserve trails</p>
            </div>

            <div v-if="error" class="alert alert-inline-error py-2 px-3 small mb-3">
              <i class="bi bi-exclamation-circle me-1"></i> {{ error }}
            </div>

            <form @submit.prevent="handleRegister">
              <div class="row g-3">
                <div class="col-md-6">
                  <label class="form-label small fw-bold text-black">Username</label>
                  <input v-model.trim="form.username" minlength="3" class="form-control" placeholder="johndoe" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-bold text-black">Full Name</label>
                  <input v-model.trim="form.full_name" class="form-control" placeholder="John Doe" required />
                </div>
                <div class="col-12">
                  <label class="form-label small fw-bold text-black">Email Address</label>
                  <input v-model.trim="form.email" type="email" class="form-control" placeholder="john@example.com" required />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-bold text-black">Phone</label>
                  <input v-model.trim="form.phone" class="form-control" placeholder="9876543210" />
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-bold text-black">Password (min 4 chars)</label>
                  <input v-model="form.password" type="password" minlength="4" class="form-control" placeholder="••••••••" required />
                </div>
              </div>

              <button :disabled="loading" class="btn btn-tma w-100 py-2 mt-4">
                <span v-if="loading" class="spinner-border spinner-border-sm me-1"></span>
                Create Trekker Account
              </button>
            </form>

            <div class="mt-4 pt-3 border-top text-center">
              <span class="small text-muted-tma">Already registered? </span>
              <router-link to="/login" class="small fw-bold text-brown text-decoration-none">Sign In</router-link>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const routerInstance = VueRouter.useRouter();
        const form = Vue.reactive({ username: '', email: '', password: '', full_name: '', phone: '' });
        const error = Vue.ref('');
        const loading = Vue.ref(false);

        const handleRegister = async () => {
            error.value = '';
            loading.value = true;
            try {
                const res = await api.post('/api/auth/register', form);
                store.login(res.data.token, res.data.user);
                store.showAlert('success', 'Account created successfully! Welcome to Trailhead.');
                routerInstance.push('/dashboard');
            } catch (err) {
                error.value = err.response?.data?.error || 'Registration failed. Please verify your details.';
            } finally {
                loading.value = false;
            }
        };

        return { form, error, loading, handleRegister };
    }
};

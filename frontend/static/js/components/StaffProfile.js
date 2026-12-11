const StaffProfile = {
    template: `
    <div class="container py-4">
      <div class="row justify-content-center">
        <div class="col-md-7 col-lg-6">
          <div class="card card-tma p-4 p-md-5">
            <h4 class="fw-bold text-black mb-1"><i class="bi bi-person-circle text-brown me-1"></i> Staff Profile</h4>
            <p class="text-muted-tma small mb-4">View your account details and update your contact information</p>

            <form @submit.prevent="updateProfile">
              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Full Name</label>
                <input v-model.trim="form.full_name" class="form-control" required />
              </div>

              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Phone Number</label>
                <input v-model.trim="form.phone" class="form-control" placeholder="9876543210" />
              </div>

              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Email Address</label>
                <input :value="store.user?.email" class="form-control" disabled />
                <span class="text-muted-tma small">Email address cannot be modified</span>
              </div>

              <div class="mb-4">
                <label class="form-label small fw-bold text-black">Username</label>
                <input :value="store.user?.username" class="form-control" disabled />
              </div>

              <button :disabled="saving" class="btn btn-tma w-100 py-2">
                <span v-if="saving" class="spinner-border spinner-border-sm me-1"></span>
                Save Changes
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const form = Vue.reactive({
            full_name: store.user?.full_name || '',
            phone: store.user?.phone || ''
        });
        const saving = Vue.ref(false);

        const loadProfile = async () => {
            try {
                const res = await api.get('/api/staff/profile');
                form.full_name = res.data.user.full_name;
                form.phone = res.data.user.phone || '';
                store.updateUser(res.data.user);
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Failed to load staff profile.');
            }
        };

        const updateProfile = async () => {
            saving.value = true;
            try {
                const res = await api.put('/api/staff/profile', form);
                store.updateUser(res.data.user);
                store.showAlert('success', 'Profile updated successfully.');
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Failed to update profile.');
            } finally {
                saving.value = false;
            }
        };

        Vue.onMounted(loadProfile);

        return { form, saving, store, updateProfile };
    }
};

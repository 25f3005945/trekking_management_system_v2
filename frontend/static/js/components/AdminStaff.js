const AdminStaff = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">Trek Staff Directory</h3>
          <p class="text-muted-tma small mb-0">Create and oversee expedition leaders and field coordinators</p>
        </div>
        <button class="btn btn-tma btn-sm px-3" @click="openModal()"><i class="bi bi-person-plus me-1"></i> Add Trek Staff</button>
      </div>

      <div class="card card-tma p-3 mb-4">
        <input v-model="search" @input="loadStaff" class="form-control" placeholder="Search staff by name, email, or username..." />
      </div>

      <div class="card card-tma overflow-hidden">
        <div class="table-responsive">
          <table class="table table-tma table-hover align-middle">
            <thead>
              <tr>
                <th>Name & Username</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in staff" :key="s.id">
                <td>
                  <strong class="text-black">{{ s.full_name }}</strong>
                  <div class="small text-muted-tma">@{{ s.username }}</div>
                </td>
                <td>
                  <div><i class="bi bi-envelope text-brown me-1"></i>{{ s.email }}</div>
                  <div v-if="s.phone" class="small text-muted-tma"><i class="bi bi-telephone me-1"></i>{{ s.phone }}</div>
                </td>
                <td><span class="badge badge-tma-beige">Staff</span></td>
                <td>
                  <span class="badge" :class="!s.is_approved ? 'badge-tma-tan' : s.is_active ? 'badge-tma-brown' : 'badge-tma-black'">
                    {{ !s.is_approved ? 'Pending Approval' : s.is_active ? 'Active' : 'Deactivated' }}
                  </span>
                </td>
                <td class="small text-muted-tma">{{ s.created_at ? s.created_at.slice(0,10) : '' }}</td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-tma-outline btn-sm me-1" @click="openModal(s)" title="Edit Staff"><i class="bi bi-pencil"></i></button>
                  <button class="btn btn-sm" :class="s.is_active ? 'btn-tma-outline-black' : 'btn-tma-beige'" @click="toggleActive(s)">
                    {{ !s.is_approved ? 'Approve' : s.is_active ? 'Deactivate' : 'Activate' }}
                  </button>
                </td>
              </tr>
              <tr v-if="!staff.length">
                <td colspan="6" class="text-center py-4 text-muted-tma">No staff members enrolled yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="showModal" class="modal modal-tma show d-block" tabindex="-1" style="background: rgba(20, 18, 16, 0.55)">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-bold text-black">{{ editingId ? 'Edit Trek Staff' : 'Enroll New Trek Staff' }}</h5>
              <button type="button" class="btn-close" @click="showModal = false"></button>
            </div>
            <form @submit.prevent="saveStaff">
              <div class="modal-body">
                <div v-if="modalError" class="alert alert-inline-error py-2 px-3 small mb-3">{{ modalError }}</div>
                <div class="mb-3">
                  <label class="form-label small fw-bold text-black">Full Name</label>
                  <input v-model.trim="form.full_name" class="form-control" required placeholder="Alex Mercer" />
                </div>
                <div class="mb-3" v-if="!editingId">
                  <label class="form-label small fw-bold text-black">Username</label>
                  <input v-model.trim="form.username" class="form-control" required placeholder="alex_lead" />
                </div>
                <div class="mb-3">
                  <label class="form-label small fw-bold text-black">Email Address</label>
                  <input v-model.trim="form.email" type="email" class="form-control" required placeholder="alex@trek.local" />
                </div>
                <div class="mb-3">
                  <label class="form-label small fw-bold text-black">Phone Number</label>
                  <input v-model.trim="form.phone" class="form-control" placeholder="9876543210" />
                </div>
                <div class="mb-3">
                  <label class="form-label small fw-bold text-black">
                    {{ editingId ? 'New Password (leave blank to keep current)' : 'Initial Password (min 4 chars)' }}
                  </label>
                  <input v-model="form.password" type="password" :minlength="editingId ? 0 : 4" :required="!editingId" class="form-control" placeholder="••••••••" />
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-tma-beige btn-sm" @click="showModal = false">Cancel</button>
                <button type="submit" class="btn btn-tma btn-sm px-3">{{ editingId ? 'Update Staff' : 'Create Staff Account' }}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const staff = Vue.ref([]);
        const search = Vue.ref('');
        const showModal = Vue.ref(false);
        const editingId = Vue.ref(null);
        const modalError = Vue.ref('');
        const form = Vue.reactive({ full_name: '', username: '', email: '', phone: '', password: '' });

        const loadStaff = async () => {
            try {
                const res = await api.get('/api/admin/staff?q=' + encodeURIComponent(search.value));
                staff.value = res.data.staff;
            } catch (err) {
                store.showAlert('danger', 'Failed to fetch staff directory.');
            }
        };

        const openModal = (s = null) => {
            modalError.value = '';
            if (s) {
                editingId.value = s.id;
                Object.assign(form, {
                    full_name: s.full_name, username: s.username, email: s.email, phone: s.phone || '', password: ''
                });
            } else {
                editingId.value = null;
                Object.assign(form, { full_name: '', username: '', email: '', phone: '', password: '' });
            }
            showModal.value = true;
        };

        const saveStaff = async () => {
            modalError.value = '';
            try {
                if (editingId.value) {
                    const payload = { full_name: form.full_name, email: form.email, phone: form.phone };
                    if (form.password.trim()) payload.password = form.password;
                    await api.put('/api/admin/staff/' + editingId.value, payload);
                    store.showAlert('success', 'Staff details updated.');
                } else {
                    await api.post('/api/admin/staff', form);
                    store.showAlert('success', 'Staff account created successfully.');
                }
                showModal.value = false;
                loadStaff();
            } catch (err) {
                modalError.value = err.response?.data?.error || 'Failed to save staff account.';
            }
        };

        const toggleActive = async (s) => {
            try {
                await api.put('/api/admin/users/' + s.id + '/toggle-active');
                store.showAlert('success', `Staff ${s.full_name} status updated.`);
                loadStaff();
            } catch (err) {
                store.showAlert('danger', 'Could not update staff status.');
            }
        };

        Vue.onMounted(loadStaff);

        return { staff, search, showModal, editingId, modalError, form, loadStaff, openModal, saveStaff, toggleActive };
    }
};

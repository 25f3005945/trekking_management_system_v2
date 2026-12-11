const AdminUsers = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">User & Participant Roster</h3>
          <p class="text-muted-tma small mb-0">Search registered trekkers and staff, toggle active status, or blacklist accounts</p>
        </div>
      </div>

      <div class="card card-tma p-3 mb-4">
        <input v-model="search" @input="loadUsers" class="form-control" placeholder="Search by name, email, or username..." />
      </div>

      <div class="card card-tma overflow-hidden">
        <div class="table-responsive">
          <table class="table table-tma table-hover align-middle">
            <thead>
              <tr>
                <th>Account</th>
                <th>Email & Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Blacklist</th>
                <th>Registered</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="u in users" :key="u.id">
                <td>
                  <strong class="text-black">{{ u.full_name }}</strong>
                  <div class="small text-muted-tma">@{{ u.username }}</div>
                </td>
                <td>
                  <div>{{ u.email }}</div>
                  <div class="small text-muted-tma">{{ u.phone || 'No phone' }}</div>
                </td>
                <td><span class="badge" :class="u.role === 'staff' ? 'badge-tma-beige' : 'badge-tma-offwhite'">{{ u.role }}</span></td>
                <td>
                  <span class="badge" :class="u.is_active ? 'badge-tma-brown' : 'badge-tma-black'">
                    {{ u.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td>
                  <span v-if="u.is_blacklisted" class="badge badge-tma-black"><i class="bi bi-slash-circle me-1"></i>Blacklisted</span>
                  <span v-else class="badge badge-tma-offwhite">Clear</span>
                </td>
                <td class="small text-muted-tma">{{ u.created_at ? u.created_at.slice(0,10) : '' }}</td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-tma-beige me-1" @click="toggleActive(u)">
                    {{ u.is_active ? 'Deactivate' : 'Activate' }}
                  </button>
                  <button class="btn btn-sm" :class="u.is_blacklisted ? 'btn-tma-outline' : 'btn-tma-outline-black'" @click="toggleBlacklist(u)">
                    {{ u.is_blacklisted ? 'Remove Blacklist' : 'Blacklist' }}
                  </button>
                </td>
              </tr>
              <tr v-if="!users.length">
                <td colspan="7" class="text-center py-4 text-muted-tma">No users found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    setup() {
        const users = Vue.ref([]);
        const search = Vue.ref('');

        const loadUsers = async () => {
            try {
                const res = await api.get('/api/admin/users?q=' + encodeURIComponent(search.value));
                users.value = res.data.users;
            } catch (err) {
                store.showAlert('danger', 'Failed to fetch users.');
            }
        };

        const toggleActive = async (u) => {
            try {
                await api.put('/api/admin/users/' + u.id + '/toggle-active');
                store.showAlert('success', `User ${u.full_name} status updated.`);
                loadUsers();
            } catch (err) {
                store.showAlert('danger', 'Could not update user.');
            }
        };

        const toggleBlacklist = async (u) => {
            try {
                await api.put('/api/admin/users/' + u.id + '/blacklist');
                store.showAlert('success', `User ${u.full_name} blacklist flag updated.`);
                loadUsers();
            } catch (err) {
                store.showAlert('danger', 'Could not update blacklist.');
            }
        };

        Vue.onMounted(loadUsers);

        return { users, search, loadUsers, toggleActive, toggleBlacklist };
    }
};

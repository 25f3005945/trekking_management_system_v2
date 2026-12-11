const AdminTreks = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">Trekking Routes Management</h3>
          <p class="text-muted-tma small mb-0">Create, edit, assign staff, and track all trekking itineraries</p>
        </div>
        <button class="btn btn-tma btn-sm px-3" @click="openModal()"><i class="bi bi-plus-lg me-1"></i> Create Route</button>
      </div>

      <div class="card card-tma p-3 mb-4">
        <div class="row g-2 align-items-center">
          <div class="col-md-8">
            <input v-model="search" @input="loadTreks" class="form-control" placeholder="Search by trek name or location..." />
          </div>
          <div class="col-md-4 text-md-end">
            <span class="text-muted-tma small align-middle me-2">Showing {{ treks.length }} routes</span>
            <button class="btn btn-tma-beige btn-sm" @click="loadTreks"><i class="bi bi-arrow-clockwise"></i> Refresh</button>
          </div>
        </div>
      </div>

      <div class="card card-tma overflow-hidden">
        <div class="table-responsive">
          <table class="table table-tma table-hover align-middle">
            <thead>
              <tr>
                <th>Route Name</th>
                <th>Location</th>
                <th>Difficulty</th>
                <th>Dates & Duration</th>
                <th>Slots & Bookings</th>
                <th>Staff Assigned</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in treks" :key="t.id">
                <td>
                  <strong class="text-black">{{ t.name }}</strong>
                  <div class="small text-muted-tma text-truncate" style="max-width: 210px;">{{ t.description || 'No description' }}</div>
                </td>
                <td>{{ t.location }}</td>
                <td>
                  <span class="badge" :class="diffClass(t.difficulty)">{{ t.difficulty }}</span>
                </td>
                <td class="small">
                  <div class="text-black">{{ t.start_date }} to {{ t.end_date }}</div>
                  <span class="text-muted-tma">{{ t.duration_days }} days</span>
                </td>
                <td>
                  <span class="fw-bold text-black">{{ t.available_slots }}</span> / {{ t.total_slots }} available
                  <div class="small text-muted-tma">{{ t.booked_count || 0 }} booked</div>
                </td>
                <td>
                  <span v-if="t.staff_name" class="badge badge-tma-beige"><i class="bi bi-person-badge me-1"></i>{{ t.staff_name }}</span>
                  <span v-else class="badge badge-tma-offwhite">Unassigned</span>
                </td>
                <td>
                  <span class="badge" :class="statusClass(t.status)">{{ t.status }}</span>
                </td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-tma-outline btn-sm me-1" @click="openModal(t)" title="Edit Trek"><i class="bi bi-pencil"></i></button>
                  <button class="btn btn-tma-outline-black btn-sm" @click="deleteTrek(t)" title="Delete Trek"><i class="bi bi-trash"></i></button>
                </td>
              </tr>
              <tr v-if="!treks.length">
                <td colspan="8" class="text-center py-4 text-muted-tma">No trekking routes found.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-if="showModal" class="modal modal-tma show d-block" tabindex="-1" style="background: rgba(20, 18, 16, 0.55)">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title fw-bold text-black">{{ editingId ? 'Edit Trek Route' : 'Create New Trek Route' }}</h5>
              <button type="button" class="btn-close" @click="showModal = false"></button>
            </div>
            <form @submit.prevent="saveTrek">
              <div class="modal-body">
                <div v-if="modalError" class="alert alert-inline-error py-2 px-3 small mb-3">{{ modalError }}</div>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">Trek Name</label>
                    <input v-model.trim="form.name" class="form-control" required placeholder="e.g. Roopkund Trail" />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">Location</label>
                    <input v-model.trim="form.location" class="form-control" required placeholder="e.g. Uttarakhand, India" />
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small fw-bold text-black">Difficulty</label>
                    <select v-model="form.difficulty" class="form-select" required>
                      <option>Easy</option>
                      <option>Moderate</option>
                      <option>Hard</option>
                    </select>
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small fw-bold text-black">Duration (Days)</label>
                    <input v-model.number="form.duration_days" type="number" min="1" class="form-control" required />
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small fw-bold text-black">Total Capacity</label>
                    <input v-model.number="form.total_slots" type="number" min="1" class="form-control" required />
                  </div>
                  <div class="col-md-3">
                    <label class="form-label small fw-bold text-black">Fee (INR)</label>
                    <input v-model.number="form.price" type="number" min="0" step="0.01" class="form-control" />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">Start Date</label>
                    <input v-model="form.start_date" type="date" class="form-control" required />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">End Date</label>
                    <input v-model="form.end_date" type="date" class="form-control" required />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">Assign Staff Coordinator</label>
                    <select v-model="form.assigned_staff_id" class="form-select">
                      <option :value="null">-- None (Unassigned) --</option>
                      <option v-for="s in staffList" :key="s.id" :value="s.id">{{ s.full_name }} ({{ s.email }})</option>
                    </select>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-bold text-black">Status</label>
                    <select v-model="form.status" class="form-select" required>
                      <option>Pending</option>
                      <option>Approved</option>
                      <option>Open</option>
                      <option>Closed</option>
                      <option>In Progress</option>
                      <option>Completed</option>
                    </select>
                  </div>
                  <div class="col-12">
                    <label class="form-label small fw-bold text-black">Description & Instructions</label>
                    <textarea v-model.trim="form.description" class="form-control" rows="3" placeholder="Provide altitude details, gear recommendations, base camp meetups..."></textarea>
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-tma-beige btn-sm" @click="showModal = false">Cancel</button>
                <button type="submit" class="btn btn-tma btn-sm px-3">Save Route</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const treks = Vue.ref([]);
        const staffList = Vue.ref([]);
        const search = Vue.ref('');
        const showModal = Vue.ref(false);
        const editingId = Vue.ref(null);
        const modalError = Vue.ref('');

        const defaultForm = () => ({
            name: '', location: '', difficulty: 'Moderate', duration_days: 5,
            total_slots: 20, price: 0, start_date: '', end_date: '', assigned_staff_id: null,
            status: 'Pending', description: ''
        });
        const form = Vue.reactive(defaultForm());

        const diffClass = (d) => ({
            Easy: 'badge-tma-beige',
            Moderate: 'badge-tma-tan',
            Hard: 'badge-tma-black'
        }[d] || 'badge-tma-offwhite');

        const statusClass = (s) => ({
            Pending: 'badge-tma-offwhite',
            Approved: 'badge-tma-beige',
            Open: 'badge-tma-brown',
            Closed: 'badge-tma-espresso',
            'In Progress': 'badge-tma-tan',
            Completed: 'badge-tma-black'
        }[s] || 'badge-tma-offwhite');

        const loadTreks = async () => {
            try {
                const res = await api.get('/api/admin/treks?q=' + encodeURIComponent(search.value));
                treks.value = res.data.treks;
            } catch (err) {
                store.showAlert('danger', 'Failed to fetch treks.');
            }
        };

        const loadStaff = async () => {
            try {
                const res = await api.get('/api/admin/staff');
                staffList.value = res.data.staff.filter(s => s.is_active && !s.is_blacklisted);
            } catch (err) {}
        };

        const openModal = (trek = null) => {
            modalError.value = '';
            if (trek) {
                editingId.value = trek.id;
                Object.assign(form, {
                    name: trek.name, location: trek.location, difficulty: trek.difficulty,
                    duration_days: trek.duration_days, total_slots: trek.total_slots,
                    price: trek.price || 0,
                    start_date: trek.start_date, end_date: trek.end_date,
                    assigned_staff_id: trek.assigned_staff_id, status: trek.status,
                    description: trek.description || ''
                });
            } else {
                editingId.value = null;
                Object.assign(form, defaultForm());
            }
            showModal.value = true;
        };

        const saveTrek = async () => {
            modalError.value = '';
            if (form.end_date < form.start_date) {
                modalError.value = 'End date must be on or after start date.';
                return;
            }
            try {
                if (editingId.value) {
                    await api.put('/api/admin/treks/' + editingId.value, form);
                    store.showAlert('success', 'Trek updated successfully.');
                } else {
                    await api.post('/api/admin/treks', form);
                    store.showAlert('success', 'New trek created successfully.');
                }
                showModal.value = false;
                loadTreks();
            } catch (err) {
                modalError.value = err.response?.data?.error || 'Failed to save trek details.';
            }
        };

        const deleteTrek = async (trek) => {
            if (!confirm(`Are you sure you want to delete "${trek.name}"?`)) return;
            try {
                await api.delete('/api/admin/treks/' + trek.id);
                store.showAlert('success', 'Trek deleted.');
                loadTreks();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Cannot delete trek with active bookings.');
            }
        };

        Vue.onMounted(() => {
            loadTreks();
            loadStaff();
        });

        return {
            treks, staffList, search, showModal, editingId, modalError, form,
            diffClass, statusClass, loadTreks, openModal, saveTrek, deleteTrek
        };
    }
};

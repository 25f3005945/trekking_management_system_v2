const StaffTrekDetail = {
    template: `
    <div class="container py-4">
      <div class="mb-3">
        <router-link to="/staff" class="btn btn-tma-beige btn-sm mb-3"><i class="bi bi-arrow-left me-1"></i> Back to Dashboard</router-link>
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h3 class="fw-bold text-black mb-0">{{ trek.name }}</h3>
            <span class="text-muted-tma small"><i class="bi bi-geo-alt text-brown me-1"></i>{{ trek.location }} · {{ trek.difficulty }} · {{ trek.duration_days }} days</span>
          </div>
          <span class="badge fs-6" :class="statusClass(trek.status)">{{ trek.status }}</span>
        </div>
      </div>

      <div class="row g-4">

        <div class="col-lg-4">
          <div class="card card-tma p-4 mb-3">
            <h5 class="fw-bold text-black mb-3"><i class="bi bi-sliders text-brown me-1"></i> Trek Status & Slots</h5>
            <form @submit.prevent="updateTrek">
              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Available Slots (Max: {{ trek.total_slots }})</label>
                <input v-model.number="form.available_slots" type="number" min="0" :max="trek.total_slots" class="form-control" required />
              </div>
              <div class="mb-3">
                <label class="form-label small fw-bold text-black">Trek Status</label>
                <select v-model="form.status" class="form-select" required>
                  <option>Open</option>
                  <option>Closed</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
              </div>
              <button class="btn btn-tma btn-sm w-100 py-2 mb-2">Save Changes</button>
            </form>

            <hr class="my-3">
            <div class="text-center">
              <button :disabled="trek.status === 'Completed'" class="btn btn-tma-black btn-sm w-100 py-2" @click="completeTrek">
                <i class="bi bi-check2-all me-1"></i> Mark Trek Completed
              </button>
              <div class="small text-muted-tma mt-2">Marks this trek and all enrolled bookings as Completed</div>
            </div>
          </div>
        </div>


        <div class="col-lg-8">
          <div class="card card-tma overflow-hidden">
            <div class="p-4 border-bottom bg-offwhite d-flex justify-content-between align-items-center">
              <h5 class="fw-bold text-black mb-0"><i class="bi bi-people-fill text-brown me-1"></i> Registered Participants ({{ participants.length }})</h5>
            </div>

            <div class="table-responsive">
              <table class="table table-tma table-hover align-middle">
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th>Contact</th>
                    <th>Booking Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in participants" :key="p.booking_id">
                    <td>
                      <strong class="text-black">{{ p.user_name }}</strong>
                      <div class="small text-muted-tma">User ID: #{{ p.user_id }} · Booking #{{ p.booking_id }}</div>
                    </td>
                    <td>
                      <div><i class="bi bi-envelope text-brown me-1"></i>{{ p.email }}</div>
                      <div v-if="p.phone" class="small text-muted-tma"><i class="bi bi-telephone me-1"></i>{{ p.phone }}</div>
                    </td>
                    <td>
                      <span class="badge" :class="bookingClass(p.booking_status)">{{ p.booking_status }}</span>
                    </td>
                  </tr>
                  <tr v-if="!participants.length">
                    <td colspan="3" class="text-center py-4 text-muted-tma">No participants have registered for this trek yet.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const route = VueRouter.useRoute();
        const trekId = route.params.id;
        const trek = Vue.ref({});
        const participants = Vue.ref([]);
        const form = Vue.reactive({ available_slots: 0, status: 'Open' });

        const statusClass = (s) => ({
            Pending: 'badge-tma-offwhite',
            Approved: 'badge-tma-beige',
            Open: 'badge-tma-brown',
            Closed: 'badge-tma-espresso',
            'In Progress': 'badge-tma-tan',
            Completed: 'badge-tma-black'
        }[s] || 'badge-tma-offwhite');

        const bookingClass = (s) => ({
            Booked: 'badge-tma-brown',
            Cancelled: 'badge-tma-offwhite',
            Completed: 'badge-tma-black'
        }[s] || 'badge-tma-beige');

        const loadDetails = async () => {
            try {
                const resParts = await api.get('/api/staff/treks/' + trekId + '/participants');
                participants.value = resParts.data.participants;
                trek.value = resParts.data.trek;
                form.available_slots = trek.value.available_slots;
                form.status = ['Open', 'Closed', 'In Progress', 'Completed'].includes(trek.value.status) ? trek.value.status : 'Open';
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Failed to load trek details.');
            }
        };

        const updateTrek = async () => {
            try {
                await api.put('/api/staff/treks/' + trekId, form);
                store.showAlert('success', 'Trek parameters updated.');
                loadDetails();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Update failed.');
            }
        };

        const completeTrek = async () => {
            if (!confirm('Mark this trek and all enrolled participants as Completed?')) return;
            try {
                await api.put('/api/staff/treks/' + trekId + '/complete');
                store.showAlert('success', 'Trek marked as completed.');
                loadDetails();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Failed to mark trek as completed.');
            }
        };

        Vue.onMounted(loadDetails);

        return { trek, participants, form, statusClass, bookingClass, updateTrek, completeTrek };
    }
};

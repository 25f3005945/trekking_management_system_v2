const StaffDashboard = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 class="fw-bold text-black mb-0">Staff Field Hub</h2>
          <p class="text-muted-tma small mb-0">Coordinate assigned treks, monitor roster capacity, and finalize excursions</p>
        </div>
      </div>

      <div class="row g-4" v-if="treks.length">
        <div class="col-md-6 col-lg-4" v-for="t in treks" :key="t.id">
          <div class="card card-tma card-tma-hover h-100 p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <span class="badge" :class="statusClass(t.status)">{{ t.status }}</span>
              <span class="badge" :class="diffClass(t.difficulty)">{{ t.difficulty }}</span>
            </div>
            <h5 class="fw-bold text-black mb-1">{{ t.name }}</h5>
            <div class="text-muted-tma small mb-3"><i class="bi bi-geo-alt text-brown me-1"></i>{{ t.location }} · {{ t.duration_days }} days</div>

            <div class="mb-3 small">
              <div class="d-flex justify-content-between text-muted-tma mb-1">
                <span>Enrolled Trekkers</span>
                <span class="fw-bold text-black">{{ t.participant_count || 0 }} / {{ t.total_slots }}</span>
              </div>
              <div class="progress progress-tma">
                <div class="progress-bar progress-bar-tma" :style="{ width: Math.min(100, ((t.participant_count || 0) / Math.max(1, t.total_slots)) * 100) + '%' }"></div>
              </div>
            </div>

            <div class="small text-muted-tma mb-4">
              <div><i class="bi bi-calendar3 text-brown me-1"></i>{{ t.start_date }} to {{ t.end_date }}</div>
              <div><i class="bi bi-ticket-perforated text-brown me-1"></i>{{ t.available_slots }} slots remaining</div>
            </div>

            <div class="mt-auto">
              <router-link :to="'/staff/treks/' + t.id" class="btn btn-tma btn-sm w-100">
                <i class="bi bi-sliders me-1"></i> Manage & Participants
              </router-link>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="card card-tma p-5 text-center text-muted-tma">
        <i class="bi bi-compass fs-1 mb-2 text-brown"></i>
        <h5 class="text-black fw-bold">No Treks Assigned</h5>
        <p class="small mb-0">The Administrator has not yet assigned any expeditions to your profile.</p>
      </div>
    </div>
    `,
    setup() {
        const treks = Vue.ref([]);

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
                const res = await api.get('/api/staff/treks');
                treks.value = res.data.treks;
            } catch (err) {
                store.showAlert('danger', 'Failed to load assigned treks.');
            }
        };

        Vue.onMounted(loadTreks);

        return { treks, diffClass, statusClass };
    }
};

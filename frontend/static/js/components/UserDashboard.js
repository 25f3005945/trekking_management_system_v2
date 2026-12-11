const UserDashboard = {
    template: `
    <div class="container py-4">

      <div class="card card-tma p-4 mb-4 border-start border-4" style="border-left-color: #6b4423 !important;">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 class="fw-bold text-black mb-1">Welcome, {{ store.user?.full_name }}</h3>
            <p class="text-muted-tma small mb-0">Explore open expeditions, manage reservations, and export your trekking records.</p>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <router-link to="/treks" class="btn btn-tma btn-sm px-3"><i class="bi bi-compass me-1"></i> Find New Trails</router-link>
            <button class="btn btn-tma-outline-black btn-sm px-3" @click="triggerExport" :disabled="exporting">
              <span v-if="exporting" class="spinner-border spinner-border-sm me-1"></span>
              <i v-else class="bi bi-download me-1"></i> Export CSV History
            </button>
          </div>
        </div>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-md-4">
          <div class="stat-card">
            <span>Active Bookings</span>
            <strong>{{ activeBookings.length }}</strong>
          </div>
        </div>
        <div class="col-md-4">
          <div class="stat-card">
            <span>Completed Journeys</span>
            <strong>{{ completedBookings.length }}</strong>
          </div>
        </div>
        <div class="col-md-4">
          <div class="stat-card">
            <span>Open Expeditions</span>
            <strong>{{ openTreksCount }}</strong>
          </div>
        </div>
      </div>


      <div class="card card-tma p-4 mb-4">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h5 class="fw-bold text-black mb-0"><i class="bi bi-calendar-event text-brown me-1"></i> Your Upcoming Treks</h5>
          <router-link to="/bookings" class="small text-decoration-none fw-bold text-brown">View All Bookings →</router-link>
        </div>

        <div v-if="activeBookings.length" class="row g-3">
          <div class="col-md-6" v-for="b in activeBookings" :key="b.id">
            <div class="card-beige p-3 h-100 d-flex flex-column">
              <div class="d-flex justify-content-between align-items-start mb-1">
                <h6 class="fw-bold text-black mb-0">{{ b.trek_name }}</h6>
                <span class="badge badge-tma-brown">Booked</span>
              </div>
              <div class="small text-muted-tma mb-1"><i class="bi bi-geo-alt text-brown me-1"></i>{{ b.location }}</div>
              <div class="small text-muted-tma mb-3"><i class="bi bi-calendar text-brown me-1"></i>{{ b.start_date }} to {{ b.end_date }}</div>
              <div class="mt-auto d-flex justify-content-between align-items-center pt-2 border-top">
                <span class="small text-muted-tma">Booking #{{ b.id }}</span>
                <button class="btn btn-tma-outline-black btn-sm" @click="cancelBooking(b)">Cancel Booking</button>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="text-center py-4 text-muted-tma">
          <p class="mb-3">You don't have any upcoming treks booked right now.</p>
          <router-link to="/treks" class="btn btn-tma btn-sm px-3">Browse Available Treks</router-link>
        </div>
      </div>
    </div>
    `,
    setup() {
        const bookings = Vue.ref([]);
        const openTreksCount = Vue.ref(0);
        const exporting = Vue.ref(false);

        const activeBookings = Vue.computed(() => bookings.value.filter(b => b.status === 'Booked'));
        const completedBookings = Vue.computed(() => bookings.value.filter(b => b.status === 'Completed'));

        const loadData = async () => {
            try {
                const [resB, resT] = await Promise.all([
                    api.get('/api/bookings'),
                    api.get('/api/treks')
                ]);
                bookings.value = resB.data.bookings;
                openTreksCount.value = resT.data.treks.length;
            } catch (err) {}
        };

        const cancelBooking = async (b) => {
            if (!confirm(`Cancel booking for "${b.trek_name}"?`)) return;
            try {
                await api.put('/api/bookings/' + b.id + '/cancel');
                store.showAlert('success', 'Booking cancelled successfully.');
                loadData();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Cancellation failed.');
            }
        };

        const triggerExport = async () => {
            exporting.value = true;
            try {
                const res = await api.post('/api/export');
                const taskId = res.data.task_id;
                store.showAlert('info', 'CSV export queued. Preparing download...');
                pollExport(taskId);
            } catch (err) {
                exporting.value = false;
                store.showAlert('danger', 'Failed to trigger export.');
            }
        };

        const pollExport = (taskId) => {
            const interval = setInterval(async () => {
                try {
                    const res = await api.get('/api/export/' + taskId);
                    if (res.data.status === 'done' || res.data.status === 'completed') {
                        clearInterval(interval);
                        try {
                            await store.downloadExportFile(taskId);
                            store.showAlert('success', 'Your booking history CSV is ready and downloaded.');
                        } catch (dlErr) {
                            store.showAlert('danger', 'Export completed but file download failed.');
                        } finally {
                            exporting.value = false;
                        }
                    } else if (res.data.status === 'failed') {
                        clearInterval(interval);
                        exporting.value = false;
                        store.showAlert('danger', 'Export failed: ' + (res.data.error || 'Server error'));
                    }
                } catch (e) {
                    clearInterval(interval);
                    exporting.value = false;
                    store.showAlert('danger', 'Could not check export status.');
                }
            }, 1500);
        };

        Vue.onMounted(loadData);

        return {
            store, bookings, activeBookings, completedBookings, openTreksCount, exporting,
            cancelBooking, triggerExport
        };
    }
};

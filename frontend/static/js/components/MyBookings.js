const MyBookings = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">My Trek Bookings</h3>
          <p class="text-muted-tma small mb-0">Track your reservations, expedition dates, and cancellations</p>
        </div>
        <button class="btn btn-tma-outline-black btn-sm px-3" @click="triggerExport" :disabled="exporting">
          <span v-if="exporting" class="spinner-border spinner-border-sm me-1"></span>
          <i v-else class="bi bi-download me-1"></i> Export History CSV
        </button>
      </div>

      <div class="card card-tma overflow-hidden">
        <div class="table-responsive">
          <table class="table table-tma table-hover align-middle">
            <thead>
              <tr>
                <th>Booking Ref</th>
                <th>Trek Route</th>
                <th>Location</th>
                <th>Schedule</th>
                <th>Booking Date</th>
                <th>Status</th>
                <th class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in bookings" :key="b.id">
                <td class="fw-bold text-brown">#{{ b.id }}</td>
                <td><strong class="text-black">{{ b.trek_name }}</strong></td>
                <td>{{ b.location }}</td>
                <td class="small">{{ b.start_date }} to {{ b.end_date }}</td>
                <td class="small text-muted-tma">{{ b.booking_date ? b.booking_date.slice(0, 16).replace('T', ' ') : '' }}</td>
                <td>
                  <span class="badge" :class="bookingClass(b.status)">{{ b.status }}</span>
                </td>
                <td class="text-end">
                  <button v-if="b.status === 'Booked'" class="btn btn-tma-outline-black btn-sm" @click="cancelBooking(b)">
                    Cancel
                  </button>
                  <span v-else class="text-muted-tma small">—</span>
                </td>
              </tr>
              <tr v-if="!bookings.length">
                <td colspan="7" class="text-center py-5 text-muted-tma">
                  No bookings found. <router-link to="/treks" class="text-brown fw-bold">Explore available treks</router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    setup() {
        const bookings = Vue.ref([]);
        const exporting = Vue.ref(false);

        const bookingClass = (s) => ({
            Booked: 'badge-tma-brown',
            Cancelled: 'badge-tma-offwhite',
            Completed: 'badge-tma-black'
        }[s] || 'badge-tma-beige');

        const loadBookings = async () => {
            try {
                const res = await api.get('/api/bookings');
                bookings.value = res.data.bookings;
            } catch (err) {
                store.showAlert('danger', 'Failed to retrieve bookings.');
            }
        };

        const cancelBooking = async (b) => {
            if (!confirm(`Are you sure you want to cancel your booking for "${b.trek_name}"?`)) return;
            try {
                await api.put('/api/bookings/' + b.id + '/cancel');
                store.showAlert('success', 'Booking cancelled. Your slot has been returned.');
                loadBookings();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Cancellation failed.');
            }
        };

        const triggerExport = async () => {
            exporting.value = true;
            try {
                const res = await api.post('/api/export');
                const taskId = res.data.task_id;
                store.showAlert('info', 'Export requested. Processing in background...');
                const interval = setInterval(async () => {
                    try {
                        const s = await api.get('/api/export/' + taskId);
                        if (s.data.status === 'done' || s.data.status === 'completed') {
                            clearInterval(interval);
                            try {
                                await store.downloadExportFile(taskId);
                                store.showAlert('success', 'Your CSV export is ready and downloaded!');
                            } catch (dlErr) {
                                store.showAlert('danger', 'Export finished, but download failed.');
                            } finally {
                                exporting.value = false;
                            }
                        } else if (s.data.status === 'failed') {
                            clearInterval(interval);
                            exporting.value = false;
                            store.showAlert('danger', 'Export failed.');
                        }
                    } catch (e) {
                        clearInterval(interval);
                        exporting.value = false;
                    }
                }, 1500);
            } catch (err) {
                exporting.value = false;
                store.showAlert('danger', 'Could not start export.');
            }
        };

        Vue.onMounted(loadBookings);

        return { bookings, exporting, bookingClass, cancelBooking, triggerExport };
    }
};

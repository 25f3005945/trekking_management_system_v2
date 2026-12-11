const AdminBookings = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">System Bookings Ledger</h3>
          <p class="text-muted-tma small mb-0">Master record of all trek registrations, participants, and trip states</p>
        </div>
        <button class="btn btn-tma-beige btn-sm" @click="loadBookings"><i class="bi bi-arrow-clockwise me-1"></i> Refresh</button>
      </div>

      <div class="card card-tma p-3 mb-4">
        <div class="row g-2">
          <div class="col-md-8">
            <input v-model="search" @input="loadBookings" class="form-control" placeholder="Search by trek, location, or participant..." />
          </div>
          <div class="col-md-4">
            <select v-model="statusFilter" @change="loadBookings" class="form-select">
              <option value="">All Booking Statuses</option>
              <option>Booked</option>
              <option>Completed</option>
              <option>Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      <div class="card card-tma overflow-hidden">
        <div class="table-responsive">
          <table class="table table-tma table-hover align-middle">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Trek Route</th>
                <th>Participant</th>
                <th>Schedule</th>
                <th>Booking Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in bookings" :key="b.id">
                <td class="fw-bold text-brown">#{{ b.id }}</td>
                <td>
                  <strong class="text-black">{{ b.trek_name }}</strong>
                  <div class="small text-muted-tma">{{ b.location }}</div>
                </td>
                <td>
                  <strong class="text-black">{{ b.user_name }}</strong>
                  <div class="small text-muted-tma">ID: #{{ b.user_id }}</div>
                </td>
                <td class="small">{{ b.start_date }} to {{ b.end_date }}</td>
                <td class="small text-muted-tma">{{ b.booking_date ? b.booking_date.slice(0, 16).replace('T', ' ') : '' }}</td>
                <td>
                  <span class="badge" :class="bookingClass(b.status)">{{ b.status }}</span>
                </td>
              </tr>
              <tr v-if="!bookings.length">
                <td colspan="6" class="text-center py-4 text-muted-tma">No bookings recorded in the system.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    setup() {
        const bookings = Vue.ref([]);
        const search = Vue.ref('');
        const statusFilter = Vue.ref('');

        const bookingClass = (s) => ({
            Booked: 'badge-tma-brown',
            Cancelled: 'badge-tma-offwhite',
            Completed: 'badge-tma-black'
        }[s] || 'badge-tma-beige');

        const loadBookings = async () => {
            try {
                const params = new URLSearchParams();
                if (search.value) params.append('q', search.value);
                if (statusFilter.value) params.append('status', statusFilter.value);
                const res = await api.get('/api/admin/bookings?' + params.toString());
                bookings.value = res.data.bookings;
            } catch (err) {
                store.showAlert('danger', 'Failed to fetch bookings ledger.');
            }
        };

        Vue.onMounted(loadBookings);

        return { bookings, search, statusFilter, bookingClass, loadBookings };
    }
};

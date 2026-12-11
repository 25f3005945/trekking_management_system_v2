const TrekHistory = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h3 class="fw-bold text-black mb-0">Trekking Milestones & History</h3>
          <p class="text-muted-tma small mb-0">A permanent archive of all completed excursions you participated in</p>
        </div>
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
                <th>Completion Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in history" :key="b.id">
                <td class="fw-bold text-brown">#{{ b.id }}</td>
                <td><strong class="text-black">{{ b.trek_name }}</strong></td>
                <td>{{ b.location }}</td>
                <td class="small">{{ b.start_date }} to {{ b.end_date }}</td>
                <td>
                  <span class="badge badge-tma-black"><i class="bi bi-award-fill me-1 text-beige"></i>Completed</span>
                </td>
              </tr>
              <tr v-if="!history.length">
                <td colspan="5" class="text-center py-5 text-muted-tma">
                  No completed treks recorded yet. Once your expeditions are wrapped up, they will appear here!
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    `,
    setup() {
        const history = Vue.ref([]);

        const loadHistory = async () => {
            try {
                const res = await api.get('/api/history');
                history.value = res.data.bookings;
            } catch (err) {
                store.showAlert('danger', 'Failed to retrieve trekking history.');
            }
        };

        Vue.onMounted(loadHistory);

        return { history };
    }
};

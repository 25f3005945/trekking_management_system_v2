const AdminDashboard = {
    template: `
    <div class="container py-4">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h2 class="fw-bold text-black mb-0">Admin Overview</h2>
          <p class="text-muted-tma small mb-0">System performance, expedition metrics, and quick management controls</p>
        </div>
        <div class="d-flex gap-2">
          <router-link to="/admin/treks" class="btn btn-tma btn-sm px-3"><i class="bi bi-plus-circle me-1"></i> Create Trek</router-link>
          <router-link to="/admin/staff" class="btn btn-tma-outline-black btn-sm px-3"><i class="bi bi-person-plus me-1"></i> Add Staff</router-link>
        </div>
      </div>

      <div class="row g-3 mb-4">
        <div class="col-6 col-md-4 col-lg">
          <div class="stat-card">
            <span>Total Treks</span>
            <strong>{{ stats.total_treks || 0 }}</strong>
          </div>
        </div>
        <div class="col-6 col-md-4 col-lg">
          <div class="stat-card">
            <span>Registered Trekkers</span>
            <strong>{{ stats.total_users || 0 }}</strong>
          </div>
        </div>
        <div class="col-6 col-md-4 col-lg">
          <div class="stat-card">
            <span>Trek Staff</span>
            <strong>{{ stats.total_staff || 0 }}</strong>
          </div>
        </div>
        <div class="col-6 col-md-6 col-lg">
          <div class="stat-card">
            <span>Total Bookings</span>
            <strong>{{ stats.total_bookings || 0 }}</strong>
          </div>
        </div>
        <div class="col-12 col-md-6 col-lg">
          <div class="stat-card">
            <span>Active Participants</span>
            <strong>{{ stats.total_participants || 0 }}</strong>
          </div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="card card-tma p-4 h-100">
            <h5 class="fw-bold text-black mb-3"><i class="bi bi-bar-chart-fill text-brown me-1"></i> Popular Treks by Bookings</h5>
            <div class="flex-grow-1" style="min-height: 270px; position: relative;">
              <canvas id="popularTreksChart"></canvas>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="card card-tma p-4 h-100 d-flex flex-column">
            <h5 class="fw-bold text-black mb-3"><i class="bi bi-award text-brown me-1"></i> Top Ranked Routes</h5>
            <div v-if="stats.popular_treks && stats.popular_treks.length" class="flex-grow-1">
              <div v-for="(trek, idx) in stats.popular_treks" :key="trek.id" class="d-flex justify-content-between align-items-center py-2 border-bottom">
                <div>
                  <span class="badge badge-tma-beige me-2">#{{ idx + 1 }}</span>
                  <strong class="text-black">{{ trek.name }}</strong>
                  <div class="small text-muted-tma">{{ trek.location }} · {{ trek.difficulty }}</div>
                </div>
                <span class="badge badge-tma-brown rounded-pill">{{ trek.booked_count }} bookings</span>
              </div>
            </div>
            <p v-else class="text-muted-tma small py-4 text-center flex-grow-1">No bookings recorded yet.</p>

            <div class="mt-4 pt-3 border-top">
              <h6 class="fw-bold small text-uppercase text-brown-light">Management Shortcuts</h6>
              <div class="d-flex flex-wrap gap-2 mt-2">
                <router-link to="/admin/treks" class="btn btn-tma-beige btn-sm">All Treks</router-link>
                <router-link to="/admin/staff" class="btn btn-tma-beige btn-sm">Staff Directory</router-link>
                <router-link to="/admin/users" class="btn btn-tma-beige btn-sm">User Roster</router-link>
                <router-link to="/admin/bookings" class="btn btn-tma-beige btn-sm">Bookings Log</router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const stats = Vue.ref({});
        let chartInstance = null;

        const renderChart = (popularTreks) => {
            const ctx = document.getElementById('popularTreksChart');
            if (!ctx) return;
            if (chartInstance) chartInstance.destroy();

            const labels = (popularTreks || []).map(t => t.name.length > 16 ? t.name.slice(0, 16) + '...' : t.name);
            const data = (popularTreks || []).map(t => t.booked_count);
            const palette = ['#2c1a0c', '#6b4423', '#9c744f', '#c4b396', '#141210'];

            chartInstance = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: labels.length ? labels : ['No Data'],
                    datasets: [{
                        label: 'Bookings',
                        data: data.length ? data : [0],
                        backgroundColor: labels.length ? labels.map((_, i) => palette[i % palette.length]) : ['#ddd2be'],
                        borderColor: '#141210',
                        borderWidth: 1,
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: '#141210' }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: '#ebe3d5' },
                            ticks: { precision: 0, color: '#141210' }
                        }
                    }
                }
            });
        };

        const loadDashboard = async () => {
            try {
                const res = await api.get('/api/admin/dashboard');
                stats.value = res.data;
                Vue.nextTick(() => renderChart(res.data.popular_treks));
            } catch (err) {
                store.showAlert('danger', 'Failed to load admin statistics.');
            }
        };

        Vue.onMounted(loadDashboard);
        Vue.onBeforeUnmount(() => {
            if (chartInstance) chartInstance.destroy();
        });

        return { stats };
    }
};

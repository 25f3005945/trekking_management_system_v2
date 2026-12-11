const BrowseTreks = {
    template: `
    <div class="container py-4">
      <div class="mb-4">
        <h2 class="fw-bold text-black mb-1">Explore Open Trails</h2>
        <p class="text-muted-tma small mb-0">Filter by keyword, difficulty, location, or duration to find your next expedition</p>
      </div>

      <div class="card card-tma p-3 mb-4">
        <div class="row g-2 align-items-center">
          <div class="col-md-3">
            <input v-model="filters.q" @input="loadTreks" class="form-control form-control-sm" placeholder="Search title or location..." />
          </div>
          <div class="col-md-2">
            <select v-model="filters.difficulty" @change="loadTreks" class="form-select form-select-sm">
              <option value="">All Difficulties</option>
              <option>Easy</option>
              <option>Moderate</option>
              <option>Hard</option>
            </select>
          </div>
          <div class="col-md-3">
            <input v-model="filters.location" @input="loadTreks" class="form-control form-control-sm" placeholder="Filter by location..." />
          </div>
          <div class="col-6 col-md-1">
            <input v-model.number="filters.min_duration" @input="loadTreks" type="number" min="1" class="form-control form-control-sm" placeholder="Min d" title="Minimum duration (days)" />
          </div>
          <div class="col-6 col-md-1">
            <input v-model.number="filters.max_duration" @input="loadTreks" type="number" min="1" class="form-control form-control-sm" placeholder="Max d" title="Maximum duration (days)" />
          </div>
          <div class="col-md-2 text-end">
            <button class="btn btn-tma-beige btn-sm w-100" @click="resetFilters">Reset</button>
          </div>
        </div>
      </div>


      <div class="row g-4" v-if="treks.length">
        <div class="col-md-6 col-lg-4" v-for="t in treks" :key="t.id">
          <div class="card card-tma card-tma-hover h-100 overflow-hidden d-flex flex-column">
            <div class="trek-banner p-3 text-white" :class="'gradient-' + (t.id % 3)">
              <div class="d-flex justify-content-between align-items-center">
                <span class="badge badge-tma-beige">{{ t.difficulty }}</span>
                <span class="badge" :class="t.status !== 'Open' ? 'badge-tma-offwhite' : (t.available_slots > 0 ? 'badge-tma-offwhite' : 'badge-tma-black')">
                  {{ t.status === 'Open' ? (t.available_slots + ' slots left') : t.status }}
                </span>
              </div>
              <h5 class="fw-bold mt-3 mb-0 text-white">{{ t.name }}</h5>
              <div class="small text-beige"><i class="bi bi-geo-alt me-1"></i>{{ t.location }}</div>
            </div>

            <div class="p-3 d-flex flex-column flex-grow-1">
              <p class="small text-muted-tma flex-grow-1 mb-3">
                {{ t.description ? (t.description.slice(0, 110) + (t.description.length > 110 ? '...' : '')) : 'Join this guided expedition with experienced staff and organized basecamps.' }}
              </p>

              <div class="d-flex justify-content-between small text-black border-top pt-2 mb-3">
                <span><i class="bi bi-clock text-brown me-1"></i>{{ t.duration_days }} Days</span>
                <span><i class="bi bi-calendar text-brown me-1"></i>{{ t.start_date }}</span>
              </div>

              <div class="d-flex gap-2">
                <router-link :to="'/treks/' + t.id" class="btn btn-tma-outline-black btn-sm flex-grow-1">Details</router-link>
                <button
                  v-if="store.isUser && t.status === 'Open'"
                  :disabled="t.available_slots <= 0"
                  class="btn btn-tma btn-sm flex-grow-1"
                  @click="bookTrek(t)">
                  {{ t.available_slots > 0 ? 'Book Spot' : 'Full' }}
                </button>
                <span v-else-if="store.isUser && t.status === 'Approved'" class="btn btn-tma-beige btn-sm flex-grow-1 disabled">
                  Approved · Opening Soon
                </span>
                <router-link v-else-if="!store.isLoggedIn && t.status === 'Open'" to="/login" class="btn btn-tma btn-sm flex-grow-1">
                  Sign In to Book
                </router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="card card-tma p-5 text-center text-muted-tma">
        <i class="bi bi-search fs-1 mb-2 text-brown"></i>
        <h5 class="text-black fw-bold">No Matching Treks</h5>
        <p class="small mb-0">Try clearing your filters or searching for another destination.</p>
      </div>
    </div>
    `,
    setup() {
        const treks = Vue.ref([]);
        const filters = Vue.reactive({ q: '', difficulty: '', location: '', min_duration: '', max_duration: '' });

        const loadTreks = async () => {
            try {
                const params = new URLSearchParams();
                if (filters.q) params.append('q', filters.q);
                if (filters.difficulty) params.append('difficulty', filters.difficulty);
                if (filters.location) params.append('location', filters.location);
                if (filters.min_duration) params.append('min_duration', filters.min_duration);
                if (filters.max_duration) params.append('max_duration', filters.max_duration);

                const res = await api.get('/api/treks?' + params.toString());
                treks.value = res.data.treks;
            } catch (err) {
                store.showAlert('danger', 'Failed to retrieve treks list.');
            }
        };

        const resetFilters = () => {
            filters.q = '';
            filters.difficulty = '';
            filters.location = '';
            filters.min_duration = '';
            filters.max_duration = '';
            loadTreks();
        };

        const bookTrek = async (t) => {
            try {
                await api.post('/api/bookings', { trek_id: t.id });
                store.showAlert('success', `Success! Your spot on "${t.name}" has been booked.`);
                loadTreks();
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Booking failed.');
            }
        };

        Vue.onMounted(loadTreks);

        return { store, treks, filters, loadTreks, resetFilters, bookTrek };
    }
};

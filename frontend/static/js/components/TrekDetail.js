const TrekDetail = {
    template: `
    <div class="container py-4">
      <div class="mb-3">
        <router-link to="/treks" class="btn btn-tma-beige btn-sm"><i class="bi bi-arrow-left me-1"></i> Back to Trails</router-link>
      </div>

      <div class="card card-tma overflow-hidden" v-if="trek.id">
        <div class="p-4 p-md-5 text-white" :class="'gradient-' + (trek.id % 3)">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge badge-tma-beige fs-6">{{ trek.difficulty }}</span>
            <span class="badge badge-tma-offwhite">{{ trek.status }}</span>
          </div>
          <h1 class="fw-bold text-white">{{ trek.name }}</h1>
          <p class="lead mb-0 text-beige"><i class="bi bi-geo-alt me-1"></i>{{ trek.location }}</p>
        </div>

        <div class="p-4 p-md-5">
          <div class="row g-4">
            <div class="col-lg-8">
              <h4 class="fw-bold text-black mb-3">Expedition Overview</h4>
              <p class="text-muted-tma" style="line-height: 1.8; white-space: pre-line;">
                {{ trek.description || 'Embark on a curated mountain expedition organized with experienced guides and structured itineraries.' }}
              </p>

              <hr class="my-4">

              <h5 class="fw-bold text-black mb-3">Key Expedition Details</h5>
              <div class="row g-3">
                <div class="col-sm-6">
                  <div class="p-3 card-beige">
                    <span class="text-muted-tma small">Duration</span>
                    <h6 class="fw-bold text-black mb-0"><i class="bi bi-clock text-brown me-1"></i>{{ trek.duration_days }} Days</h6>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="p-3 card-beige">
                    <span class="text-muted-tma small">Dates</span>
                    <h6 class="fw-bold text-black mb-0"><i class="bi bi-calendar text-brown me-1"></i>{{ trek.start_date }} to {{ trek.end_date }}</h6>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="p-3 card-beige">
                    <span class="text-muted-tma small">Available Slots</span>
                    <h6 class="fw-bold text-black mb-0"><i class="bi bi-person-check text-brown me-1"></i>{{ trek.available_slots }} of {{ trek.total_slots }} spots</h6>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="p-3 card-beige">
                    <span class="text-muted-tma small">Expedition Staff</span>
                    <h6 class="fw-bold text-black mb-0"><i class="bi bi-person-badge text-brown me-1"></i>{{ trek.staff_name || 'Assigned Trail Leader' }}</h6>
                  </div>
                </div>
              </div>
            </div>

            <div class="col-lg-4">
              <div class="card card-beige p-4">
                <h5 class="fw-bold text-black mb-2">Reserve Your Place</h5>
                <p class="small text-muted-tma mb-3">Instant reservation with real-time slot confirmation on Trailhead.</p>

                <div v-if="trek.price > 0" class="d-flex justify-content-between mb-2 small">
                  <span class="text-muted-tma">Expedition Fee:</span>
                  <strong class="text-black">₹{{ trek.price }}</strong>
                </div>

                <div class="d-flex justify-content-between mb-4 small">
                  <span class="text-muted-tma">Slot Availability:</span>
                  <strong class="text-black">
                    {{ trek.available_slots > 0 ? (trek.available_slots + ' available') : 'Fully Booked' }}
                  </strong>
                </div>

                <button
                  v-if="store.isUser && trek.status === 'Open'"
                  :disabled="trek.available_slots <= 0"
                  class="btn btn-tma w-100 py-2"
                  @click="bookNow">
                  {{ trek.available_slots > 0 ? 'Confirm Booking' : 'Sold Out' }}
                </button>
                <router-link v-else-if="!store.isLoggedIn" to="/login" class="btn btn-tma w-100 py-2">
                  Sign In to Book
                </router-link>
                <div v-else class="alert alert-inline-beige py-2 small mb-0 text-center">
                  Booking is only available when trek status is Open.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
    setup() {
        const route = VueRouter.useRoute();
        const routerInstance = VueRouter.useRouter();
        const trekId = route.params.id;
        const trek = Vue.ref({});

        const loadTrek = async () => {
            try {
                const res = await api.get('/api/treks/' + trekId);
                trek.value = res.data.trek;
            } catch (err) {
                store.showAlert('danger', 'Trek not found or unavailable.');
            }
        };

        const bookNow = async () => {
            try {
                await api.post('/api/bookings', { trek_id: trek.value.id });
                store.showAlert('success', 'Your spot has been confirmed!');
                routerInstance.push('/bookings');
            } catch (err) {
                store.showAlert('danger', err.response?.data?.error || 'Booking failed.');
            }
        };

        Vue.onMounted(loadTrek);

        return { store, trek, bookNow };
    }
};

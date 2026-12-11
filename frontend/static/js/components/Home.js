const Home = {
    template: `
    <div>
      <section class="hero-section">
        <div class="container">
          <div class="hero-eyebrow">Organized Mountain Expeditions</div>
          <h1><i class="bi bi-compass me-2 text-beige"></i>Find Your Next Adventure</h1>
          <p class="lead">
            Explore curated mountain trails, manage expedition rosters, reserve slots in real time, and track every milestone with TRAILHEAD.
          </p>
          <div class="mt-4 d-flex justify-content-center flex-wrap gap-3">
            <router-link to="/treks" class="btn btn-tma-beige btn-lg px-4">
              <i class="bi bi-signpost-split me-1"></i> Explore Treks
            </router-link>
            <router-link to="/login" class="btn btn-tma-outline-white btn-lg px-4">
              <i class="bi bi-box-arrow-in-right me-1"></i> Sign In
            </router-link>
          </div>
        </div>
      </section>

      <section class="container py-5">
        <div class="text-center mb-4">
          <span class="small fw-bold text-uppercase text-brown-light" style="letter-spacing: 0.14em;">The Platform</span>
          <h2 class="fw-bold text-black mt-1">Built for Trekkers, Guides & Organizers</h2>
        </div>

        <div class="row g-4">
          <div class="col-md-4" v-for="f in features" :key="f.title">
            <div class="card card-tma card-tma-hover feature-card h-100">
              <div class="feature-icon"><i :class="f.icon"></i></div>
              <h5 class="fw-bold text-black">{{ f.title }}</h5>
              <p class="text-muted-tma small mb-0">{{ f.desc }}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
    `,
    setup() {
        const routerInstance = VueRouter.useRouter();
        Vue.onMounted(() => {
            if (store.isLoggedIn) {
                if (store.isAdmin) routerInstance.replace('/admin');
                else if (store.isStaff) routerInstance.replace('/staff');
                else routerInstance.replace('/dashboard');
            }
        });
        const features = [
            {
                icon: 'bi bi-signpost-split',
                title: 'Discover Curated Trails',
                desc: 'Filter open routes by terrain difficulty, region, and trip duration with live cached availability.'
            },
            {
                icon: 'bi bi-calendar-check',
                title: 'Real-Time Slot Booking',
                desc: 'Reserve your place instantly with strict overbooking protection and duplicate booking safeguards.'
            },
            {
                icon: 'bi bi-file-earmark-spreadsheet',
                title: 'Track & Export Journeys',
                desc: 'Maintain your complete trekking history and export verified CSV reports directly from your dashboard.'
            }
        ];
        return { features };
    }
};

const { createApp } = Vue;

const App = {
    components: { Navbar },
    template: `
    <div class="d-flex flex-column min-vh-100">
      <Navbar />
      <main class="flex-grow-1">
        <router-view />
      </main>
      <footer class="footer-tma py-4 text-center small mt-auto">
        <div class="container">
          <p class="mb-1 fw-bold text-white"><i class="bi bi-compass text-beige"></i> TRAILHEAD — Trekking Management Application</p>
          <p class="mb-0 text-beige opacity-75">Built for Adventure Organizations</p>
        </div>
      </footer>
    </div>
    `
};

const app = createApp(App);
app.use(router);
app.mount('#app');

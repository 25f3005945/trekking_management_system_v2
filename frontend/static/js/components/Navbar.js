const Navbar = {
    template: `
    <nav class="navbar navbar-expand-lg navbar-dark navbar-tma sticky-top">
      <div class="container">
        <router-link class="navbar-brand d-flex align-items-center gap-2" to="/">
          <i class="bi bi-compass brand-accent"></i>
          <span>TRAILHEAD<span class="brand-accent"></span></span>
        </router-link>

        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation">
          <span class="navbar-toggler-icon"></span>
        </button>

        <div class="collapse navbar-collapse" id="mainNav">
          <ul class="navbar-nav me-auto gap-1 mt-2 mt-lg-0">
            <template v-if="!store.isLoggedIn">
              <li class="nav-item"><router-link class="nav-link" to="/" exact>Home</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/treks">Browse Treks</router-link></li>
            </template>

            <template v-if="store.isAdmin">
              <li class="nav-item"><router-link class="nav-link" to="/admin">Dashboard</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/admin/treks">Manage Treks</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/admin/staff">Manage Staff</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/admin/users">Users</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/admin/bookings">Bookings</router-link></li>
            </template>

            <template v-if="store.isStaff">
              <li class="nav-item"><router-link class="nav-link" to="/staff">Dashboard</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/staff/profile">Profile</router-link></li>
            </template>

            <template v-if="store.isUser">
              <li class="nav-item"><router-link class="nav-link" to="/dashboard">Dashboard</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/treks">Browse Treks</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/bookings">My Bookings</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/history">History</router-link></li>
              <li class="nav-item"><router-link class="nav-link" to="/profile">Profile</router-link></li>
            </template>
          </ul>

          <ul class="navbar-nav align-items-lg-center gap-2 mt-2 mt-lg-0">
            <template v-if="!store.isLoggedIn">
              <li class="nav-item">
                <router-link class="nav-link" to="/login"><i class="bi bi-box-arrow-in-right"></i> Sign In</router-link>
              </li>
              <li class="nav-item">
                <router-link class="btn btn-tma-beige btn-sm px-3" to="/register"><i class="bi bi-person-plus"></i> Register</router-link>
              </li>
            </template>
            <template v-else>
              <li class="nav-item d-flex align-items-center">
                <span class="small text-beige me-2">
                  <i class="bi bi-person-circle me-1"></i>{{ store.user.full_name }}
                  <span class="badge ms-1 text-uppercase" :class="roleBadgeClass" style="font-size: 0.65rem;">{{ store.user.role }}</span>
                </span>
              </li>
              <li class="nav-item">
                <button class="btn btn-tma-outline-white btn-sm" @click="logout">
                  <i class="bi bi-box-arrow-right"></i> Logout
                </button>
              </li>
            </template>
          </ul>
        </div>
      </div>
    </nav>


    <div v-if="store.alert" class="tma-alert alert d-flex align-items-center justify-content-between gap-3 py-2 px-3" :class="'alert-tma-' + store.alert.type" role="alert">
      <span class="small fw-semibold">{{ store.alert.message }}</span>
      <button type="button" class="btn-close" :class="store.alert.type === 'success' || store.alert.type === 'danger' ? 'btn-close-white' : ''" @click="store.alert = null" aria-label="Close"></button>
    </div>
    `,
    setup() {
        const routerInstance = VueRouter.useRouter();
        const roleBadgeClass = Vue.computed(() => {
            const r = store.user?.role;
            if (r === 'admin') return 'badge-tma-brown';
            if (r === 'staff') return 'badge-tma-beige';
            return 'badge-tma-offwhite';
        });
        const logout = () => {
            store.logout();
            store.showAlert('info', 'You have signed out.');
            routerInstance.push('/login');
        };
        return { store, roleBadgeClass, logout };
    }
};

const routes = [
    { path: '/', component: Home },
    { path: '/login', component: Login },
    { path: '/register', component: Register },

    { path: '/admin', component: AdminDashboard, meta: { role: 'admin' } },
    { path: '/admin/treks', component: AdminTreks, meta: { role: 'admin' } },
    { path: '/admin/staff', component: AdminStaff, meta: { role: 'admin' } },
    { path: '/admin/users', component: AdminUsers, meta: { role: 'admin' } },
    { path: '/admin/bookings', component: AdminBookings, meta: { role: 'admin' } },

    { path: '/staff', component: StaffDashboard, meta: { role: 'staff' } },
    { path: '/staff/profile', component: StaffProfile, meta: { role: 'staff' } },
    { path: '/staff/treks/:id', component: StaffTrekDetail, meta: { role: 'staff' } },

    { path: '/dashboard', component: UserDashboard, meta: { role: 'user' } },
    { path: '/treks', component: BrowseTreks },
    { path: '/treks/:id', component: TrekDetail },
    { path: '/bookings', component: MyBookings, meta: { role: 'user' } },
    { path: '/history', component: TrekHistory, meta: { role: 'user' } },
    { path: '/profile', component: UserProfile, meta: { role: 'user' } },

    { path: '/:pathMatch(.*)*', redirect: '/' }
];

const router = VueRouter.createRouter({
    history: VueRouter.createWebHashHistory(),
    routes,
    scrollBehavior() {
        return { top: 0 };
    }
});

router.beforeEach((to, from, next) => {
    const isLoggedIn = store.isLoggedIn;
    const userRole = store.user?.role;

    if (to.meta.role) {
        if (!isLoggedIn) {
            store.showAlert('warning', 'Please sign in to access this page.');
            return next('/login');
        }
        if (to.meta.role !== userRole) {
            store.showAlert('danger', 'Access denied for your account role.');
            if (userRole === 'admin') return next('/admin');
            if (userRole === 'staff') return next('/staff');
            return next('/dashboard');
        }
    }

    if (to.meta.requiresAuth && !isLoggedIn) {
        store.showAlert('warning', 'Please sign in first.');
        return next('/login');
    }

    if ((to.path === '/login' || to.path === '/register') && isLoggedIn) {
        if (userRole === 'admin') return next('/admin');
        if (userRole === 'staff') return next('/staff');
        return next('/dashboard');
    }

    next();
});

import { useEffect, useMemo, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';

const navLinks = [
  { path: '/dashboard', label: '成长概览', icon: 'dashboard' },
  { path: '/photos', label: '全部照片', icon: 'photo_library' },
  { path: '/timeline', label: '时光轴', icon: 'auto_stories' },
  { path: '/children', label: '宝宝档案', icon: 'child_care' },
  { path: '/albums', label: '智能相册', icon: 'auto_awesome' },
  { path: '/members', label: '家庭空间', icon: 'family_restroom' },
  { path: '/upload', label: '上传中心', icon: 'cloud_upload' },
];

export default function RootLayout() {
  const { user, isAuthenticated, logout, authMode } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleNavLinks = useMemo(
    () => authMode === 'account'
      ? navLinks
      : navLinks.filter((link) => link.path !== '/members'),
    [authMode]
  );

  const activeNav = useMemo(
    () => visibleNavLinks.find((link) => location.pathname.startsWith(link.path)),
    [location.pathname, visibleNavLinks]
  );

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Logout failed:', err);
    } finally {
      setDrawerOpen(false);
      navigate('/login');
    }
  };

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  const userInitial = (user?.displayName?.[0] || user?.email?.[0] || 'U').toUpperCase();

  const sidebarContent = (
    <>
      <div className="mb-8 lg:mb-12">
        <Link to="/" className="block">
          <h1 className="text-2xl font-semibold text-rose-900 dark:text-rose-100 italic font-headline">
            宝宝成长相册
          </h1>
          <p className="font-notoSerif tracking-tight font-light text-stone-500 mt-1">
            成长记录
          </p>
        </Link>
      </div>

      <nav className="flex-grow space-y-2 lg:space-y-4">
        {visibleNavLinks.map((link) => {
          const active = isActive(link.path);
          return (
            <Link
              key={link.path}
              to={link.path}
              className={`flex min-h-11 items-center gap-4 rounded-full px-4 py-3 font-medium transition-colors ${
                active
                  ? 'bg-rose-100/70 text-rose-900 dark:bg-stone-800/70 dark:text-rose-50 font-bold lg:border-r-4 lg:border-rose-800 lg:dark:border-rose-300'
                  : 'text-stone-500 hover:bg-rose-100/40 hover:text-rose-700 dark:text-stone-400 dark:hover:bg-stone-800/40'
              }`}
            >
              <span className="material-symbols-outlined shrink-0">{link.icon}</span>
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-4 pt-6 border-t border-rose-100/40">
        <div className="flex items-center gap-3 rounded-2xl bg-white/50 p-3 dark:bg-stone-800/40">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-200 font-bold text-rose-800 shadow-sm">
            {userInitial}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">监护人</p>
            <p className="truncate text-xs font-bold text-rose-900 dark:text-rose-100">
              {user?.displayName || user?.email || 'User'}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex min-h-11 w-full items-center gap-4 rounded-full px-4 py-2 text-stone-500 transition-colors hover:bg-rose-100/40 hover:text-rose-700"
        >
          <span className="material-symbols-outlined">logout</span>
          <span className="text-xs font-bold uppercase tracking-widest">退出登录</span>
        </button>
      </div>
    </>
  );

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <main className="flex-grow flex items-center justify-center p-4">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <aside className="fixed left-0 top-0 z-50 hidden h-screen w-72 flex-col rounded-r-[3rem] bg-rose-50/60 px-8 py-10 shadow-[32px_0_64px_-12px_rgba(159,64,67,0.04)] backdrop-blur-xl dark:bg-stone-900/60 lg:flex">
        {sidebarContent}
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-outline-variant/20 bg-white/80 px-4 backdrop-blur-md dark:bg-stone-950/70 sm:px-6 lg:ml-72 lg:h-20 lg:border-b-0 lg:bg-white/40 lg:px-12">
        <div className="flex min-w-0 items-center gap-3 lg:gap-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-rose-900 transition-colors hover:bg-rose-100 lg:hidden"
            aria-label="打开导航"
            aria-expanded={drawerOpen}
          >
            <span className="material-symbols-outlined">menu</span>
          </button>
          <div className="min-w-0">
            <span className="block truncate font-spaceGrotesk text-xs font-bold uppercase tracking-widest text-rose-800 dark:text-rose-300 lg:border-b-2 lg:border-rose-900 lg:text-sm">
              {activeNav?.label || '相册管理'}
            </span>
            <span className="block truncate text-[11px] text-stone-400 lg:hidden">
              宝宝成长相册
            </span>
          </div>
          <div className="relative hidden lg:block">
            <input
              className="w-64 rounded-full border-none bg-surface-container-highest px-6 py-2 text-xs font-bold tracking-widest focus:ring-2 focus:ring-secondary/20"
              placeholder="搜索档案..."
              type="text"
            />
            <span className="material-symbols-outlined absolute right-4 top-2 text-sm text-stone-400">
              search
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 lg:gap-6">
          <button
            onClick={() => navigate('/timeline')}
            className="hidden text-rose-800 transition-opacity hover:opacity-80 lg:block"
            title="时光轴"
          >
            <span className="material-symbols-outlined">history_edu</span>
          </button>
          <div className="hidden h-8 w-px bg-outline-variant/30 lg:block" />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[10px] font-bold uppercase tracking-tighter text-stone-400">监护人</p>
              <p className="max-w-40 truncate text-xs font-bold text-rose-900">
                {user?.displayName || user?.email || 'User'}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-200 font-bold text-rose-800 shadow-sm">
              {userInitial}
            </div>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="presentation">
          <button
            type="button"
            className="absolute inset-0 h-full w-full bg-black/45 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="关闭导航"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col overflow-y-auto bg-rose-50 px-6 py-6 shadow-2xl dark:bg-stone-900">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-widest text-stone-400">导航</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-stone-500"
                aria-label="关闭导航"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-grow px-4 py-5 sm:px-6 sm:py-6 lg:ml-72 lg:p-12">
        <Outlet />
      </main>

      <footer className="mt-auto flex flex-col gap-3 bg-stone-100 px-4 py-5 text-[10px] font-bold uppercase text-teal-700 dark:bg-stone-900 dark:text-teal-400 sm:px-6 lg:ml-72 lg:flex-row lg:items-center lg:justify-between lg:px-12">
        <div className="text-stone-400">© 2024 宝宝成长相册 | 记录生命的点滴</div>
        <div className="flex flex-wrap gap-4 lg:gap-8">
          <Link className="text-stone-400 transition-all duration-500 hover:text-teal-500" to="/children">
            宝宝档案
          </Link>
          <Link className="text-stone-400 transition-all duration-500 hover:text-teal-500" to="/albums">
            智能相册
          </Link>
          {authMode === 'account' && (
            <Link className="text-stone-400 transition-all duration-500 hover:text-teal-500" to="/members">
              家庭空间
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}

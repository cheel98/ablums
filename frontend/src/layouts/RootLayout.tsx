import { useMemo } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';
import { cn } from '@/lib/utils';

const navLinks = [
  { path: '/dashboard', label: '今日', icon: 'home' },
  { path: '/photos', label: '照片墙', icon: 'photo_library' },
  { path: '/timeline', label: '时光轴', icon: 'auto_stories' },
  { path: '/children', label: '宝宝', icon: 'child_care' },
  { path: '/albums', label: '相册', icon: 'collections_bookmark' },
  { path: '/members', label: '家人', icon: 'family_restroom' },
  { path: '/upload', label: '投放', icon: 'cloud_upload' },
];

export default function RootLayout() {
  const { user, isAuthenticated, logout, authMode } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const visibleNavLinks = useMemo(
    () =>
      authMode === 'account'
        ? navLinks
        : navLinks.filter((link) => link.path !== '/members'),
    [authMode]
  );

  const activeNav = useMemo(
    () => visibleNavLinks.find((link) => location.pathname.startsWith(link.path)),
    [location.pathname, visibleNavLinks]
  );

  const isActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard';
    return location.pathname.startsWith(path);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      navigate('/login');
    }
  };

  const userInitial = (user?.displayName?.[0] || user?.email?.[0] || '家').toUpperCase();

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background text-on-surface">
        <main className="flex min-h-screen items-center justify-center p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <header className="sticky top-0 z-40 border-b border-outline-variant/35 bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-primary text-2xl font-bold text-on-primary shadow-soft">
              相
            </span>
            <span className="min-w-0">
              <span className="block truncate font-headline text-2xl font-bold text-on-surface">
                宝宝成长相册
              </span>
              <span className="block truncate text-base text-on-surface-variant">
                {activeNav?.label || '家庭相册'} · 给家人的温暖记录本
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-2 rounded-[24px] bg-surface-container-low/85 p-2 shadow-soft lg:flex">
            {visibleNavLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={cn(
                  'flex min-h-[54px] items-center gap-2 rounded-[18px] px-4 text-base font-bold transition',
                  isActive(link.path)
                    ? 'bg-primary text-on-primary shadow-soft'
                    : 'text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface'
                )}
              >
                <span className="material-symbols-outlined text-[23px]">{link.icon}</span>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/upload')}
              className="hidden min-h-[54px] items-center gap-2 rounded-[18px] bg-secondary px-5 text-base font-bold text-white shadow-soft transition hover:-translate-y-0.5 sm:flex"
            >
              <span className="material-symbols-outlined">add_photo_alternate</span>
              投放照片
            </button>
            <div className="hidden text-right md:block">
              <p className="text-sm font-bold text-on-surface-variant">家庭管理员</p>
              <p className="max-w-36 truncate text-base font-bold text-on-surface">
                {user?.displayName || user?.email || 'User'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-surface-container-lowest text-lg font-bold text-primary-dim shadow-soft"
              title="退出登录"
            >
              {userInitial}
            </button>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
        <Outlet />
      </main>

      <nav className="fixed bottom-3 left-3 right-3 z-50 rounded-[26px] border border-outline-variant/45 bg-surface-container-low/94 p-2 shadow-album backdrop-blur lg:hidden">
        <div className="grid grid-cols-5 gap-1">
          {visibleNavLinks
            .filter((link) => ['/dashboard', '/photos', '/upload', '/timeline', '/children'].includes(link.path))
            .map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={cn(
                  'flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-[20px] text-sm font-bold transition',
                  isActive(link.path)
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant'
                )}
              >
                <span className="material-symbols-outlined text-[24px]">{link.icon}</span>
                {link.label}
              </Link>
            ))}
        </div>
      </nav>
    </div>
  );
}

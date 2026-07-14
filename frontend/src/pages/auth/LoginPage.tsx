import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    accessLogin,
    login,
    loadAuthMode,
    authMode,
    isLoading,
    error,
    clearError,
  } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accessPassword, setAccessPassword] = useState('');

  useEffect(() => {
    void loadAuthMode();
  }, [loadAuthMode]);

  const isAccountMode = authMode === 'account';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    try {
      if (isAccountMode) {
        await login(email, password);
      } else {
        await accessLogin(accessPassword.trim());
      }
      navigate('/dashboard');
    } catch {
      // Error is handled by store
    }
  };

  if (authMode === null) {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4">
        <div className="rounded-3xl bg-surface-container-lowest px-6 py-4 text-base font-semibold text-on-surface-variant shadow-soft">
          正在打开相册...
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-8 animate-fade-in">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <div className="mb-5 inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-container text-4xl font-bold text-on-primary-container shadow-soft">
            相
          </div>
          <h1 className="mb-3 text-3xl font-bold sm:text-4xl">
            {isAccountMode ? '欢迎回来' : '访问家庭相册'}
          </h1>
          <p className="mx-auto max-w-sm text-lg text-on-surface-variant">
            {isAccountMode ? '登录后继续整理宝宝的成长片段。' : '输入访问密码，就能进入这本给家人看的相册。'}
          </p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-5">
            {isAccountMode ? (
              <>
                <div>
                  <label htmlFor="email" className="mb-2 block text-base font-semibold text-on-surface">
                    邮箱地址
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    className="input"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="password" className="mb-2 block text-base font-semibold text-on-surface">
                    密码
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    className="input"
                    placeholder="请输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="accessPassword" className="mb-2 block text-base font-semibold text-on-surface">
                  访问密码
                </label>
                <input
                  id="accessPassword"
                  type="password"
                  required
                  className="input"
                  placeholder="请输入访问密码"
                  value={accessPassword}
                  onChange={(e) => setAccessPassword(e.target.value)}
                />
              </div>
            )}

            {error && (
              <div className="rounded-3xl border border-error/25 bg-error-container px-5 py-4 text-base font-semibold text-on-error-container animate-slide-up">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full text-lg"
            >
              {isLoading ? '正在处理...' : isAccountMode ? '登录' : '进入相册'}
            </button>
          </form>

          {isAccountMode && (
            <div className="mt-6 text-center">
              <p className="text-base text-on-surface-variant">
                还没有账号？{' '}
                <button
                  onClick={() => navigate('/register')}
                  className="font-bold text-primary-dim hover:text-primary"
                >
                  立即注册
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

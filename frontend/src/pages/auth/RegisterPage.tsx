import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth.store';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, loadAuthMode, authMode, isLoading, error, clearError } = useAuthStore();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    void loadAuthMode();
  }, [loadAuthMode]);

  useEffect(() => {
    if (authMode === 'access') {
      navigate('/login', { replace: true });
    }
  }, [authMode, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    try {
      await register(email, password, displayName);
      navigate('/');
    } catch {
      // Error is handled by store
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-8 animate-fade-in">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <div className="mb-5 inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary-container text-4xl font-bold text-on-secondary-container shadow-soft">
            家
          </div>
          <h1 className="mb-3 text-3xl font-bold sm:text-4xl">创建账号</h1>
          <p className="mx-auto max-w-sm text-lg text-on-surface-variant">
            建好家庭空间，把宝宝的成长瞬间稳稳收进相册里。
          </p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="displayName" className="mb-2 block text-base font-semibold text-on-surface">
                显示名称
              </label>
              <input
                id="displayName"
                type="text"
                required
                className="input"
                placeholder="例如：张奶奶"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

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
                minLength={8}
                className="input"
                placeholder="至少 8 个字符"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <p className="mt-2 text-base text-on-surface-variant">
                密码至少需要 8 个字符。
              </p>
            </div>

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
              {isLoading ? '正在创建...' : '创建账号'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-base text-on-surface-variant">
              已有账号？{' '}
              <button
                onClick={() => navigate('/login')}
                className="font-bold text-primary-dim hover:text-primary"
              >
                立即登录
              </button>
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {['安全私密', '成长记录', '永久保存'].map((item) => (
            <div key={item} className="rounded-3xl bg-surface-container-low/70 p-4 text-center text-base font-semibold text-on-surface-variant">
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

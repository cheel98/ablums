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
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4">
        <div className="text-sm text-gray-500">正在加载...</div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 animate-fade-in">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">
            {isAccountMode ? '欢迎回来' : '访问相册'}
          </h1>
          <p className="text-gray-600">
            {isAccountMode ? '登录账户继续记录美好瞬间' : '输入访问密码进入家庭相册'}
          </p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-5">
            {isAccountMode ? (
              <>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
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
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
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
                <label htmlFor="accessPassword" className="block text-sm font-medium text-gray-700 mb-2">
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
              <div className="bg-red-50 border-2 border-red-200 text-red-600 px-4 py-3 rounded-xl animate-slide-up">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full btn-primary text-lg py-3"
            >
              {isLoading ? '处理中...' : isAccountMode ? '登录' : '进入相册'}
            </button>
          </form>

          {isAccountMode && (
            <div className="mt-6 text-center">
              <p className="text-gray-600">
                还没有账号？{' '}
                <button
                  onClick={() => navigate('/register')}
                  className="text-primary-600 font-semibold hover:text-primary-700"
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

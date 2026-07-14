import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@/test/utils/test-utils';
import userEvent from '@testing-library/user-event';
import LoginPage from './LoginPage';

const mockNavigate = vi.fn();
const mockLogin = vi.fn();
const mockAccessLogin = vi.fn();
const mockLoadAuthMode = vi.fn();
const mockClearError = vi.fn();
const mockStoreState = {
  authMode: 'access' as 'access' | 'account' | null,
  isLoading: false,
  error: null as string | null,
};

vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<any>('react-router-dom')),
  useNavigate: () => mockNavigate,
}));

vi.mock('@/stores/auth.store', () => ({
  useAuthStore: () => ({
    accessLogin: mockAccessLogin,
    login: mockLogin,
    loadAuthMode: mockLoadAuthMode,
    authMode: mockStoreState.authMode,
    isLoading: mockStoreState.isLoading,
    error: mockStoreState.error,
    clearError: mockClearError,
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockResolvedValue(undefined);
    mockAccessLogin.mockResolvedValue(undefined);
    mockLoadAuthMode.mockResolvedValue(undefined);
    mockStoreState.authMode = 'access';
    mockStoreState.isLoading = false;
    mockStoreState.error = null;
  });

  it('should render access password form by default', () => {
    render(<LoginPage />);

    expect(screen.getByRole('heading', { name: /访问家庭相册/ })).toBeVisible();
    expect(screen.getByLabelText(/访问密码/)).toBeVisible();
    expect(screen.getByRole('button', { name: /进入相册/ })).toBeVisible();
    expect(screen.queryByLabelText(/邮箱地址/)).not.toBeInTheDocument();
  });

  it('should call access login with password', async () => {
    const user = userEvent.setup();

    render(<LoginPage />);

    await user.type(screen.getByLabelText(/访问密码/), '123456');
    await user.click(screen.getByRole('button', { name: /进入相册/ }));

    await waitFor(() => {
      expect(mockClearError).toHaveBeenCalled();
      expect(mockAccessLogin).toHaveBeenCalledWith('123456');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('should trim access password before login', async () => {
    const user = userEvent.setup();

    render(<LoginPage />);

    await user.type(screen.getByLabelText(/访问密码/), ' 123456 ');
    await user.click(screen.getByRole('button', { name: /进入相册/ }));

    await waitFor(() => {
      expect(mockAccessLogin).toHaveBeenCalledWith('123456');
    });
  });

  it('should render account login form in account mode', () => {
    mockStoreState.authMode = 'account';

    render(<LoginPage />);

    expect(screen.getByRole('heading', { name: /欢迎回来/ })).toBeVisible();
    expect(screen.getByLabelText(/邮箱地址/)).toBeVisible();
    expect(screen.getByLabelText(/^密码$/)).toBeVisible();
    expect(screen.getByRole('button', { name: /登录/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /立即注册/ })).toBeVisible();
  });

  it('should call account login with email and password', async () => {
    const user = userEvent.setup();
    mockStoreState.authMode = 'account';

    render(<LoginPage />);

    await user.type(screen.getByLabelText(/邮箱地址/), 'test@example.com');
    await user.type(screen.getByLabelText(/^密码$/), 'password123');
    await user.click(screen.getByRole('button', { name: /登录/ }));

    await waitFor(() => {
      expect(mockClearError).toHaveBeenCalled();
      expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'password123');
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('should navigate to register page in account mode', async () => {
    const user = userEvent.setup();
    mockStoreState.authMode = 'account';

    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /立即注册/ }));

    expect(mockNavigate).toHaveBeenCalledWith('/register');
  });

  it('should render store error message', () => {
    mockStoreState.error = '访问密码错误';

    render(<LoginPage />);

    expect(screen.getByText(/访问密码错误/)).toBeVisible();
  });
});

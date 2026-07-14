import { Injectable } from '@nestjs/common';

export type AuthMode = 'access' | 'account';

@Injectable()
export class AuthModeService {
  getMode(): AuthMode {
    const envMode = (process.env.AUTH_MODE || '').trim().toLowerCase();

    if (process.argv.includes('--account') || envMode === 'account') {
      return 'account';
    }

    return 'access';
  }

  isAccountMode(): boolean {
    return this.getMode() === 'account';
  }

  isAccessMode(): boolean {
    return this.getMode() === 'access';
  }

  getAccessPassword(): string {
    return process.env.ACCESS_PASSWORD || '123456';
  }
}

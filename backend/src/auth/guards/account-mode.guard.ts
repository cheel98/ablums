import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthModeService } from '../auth-mode.service';

@Injectable()
export class AccountModeGuard implements CanActivate {
  constructor(private readonly authMode: AuthModeService) {}

  canActivate(_context: ExecutionContext): boolean {
    if (this.authMode.isAccountMode()) {
      return true;
    }

    throw new ForbiddenException('Account features are disabled in access password mode');
  }
}

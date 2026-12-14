import { type DynamicModule, Module } from '@nestjs/common';
import type { AppConfig } from '../../config/config';
import { InfraModule } from '../../infra/infra.module';
import { AuthModule } from '../auth/auth.module';
import { EmailAuthModule } from '../auth/email/email-auth.module';
import { LocalAuthModule } from '../auth/local/local-auth.module';
import { IdentityModule } from '../identity/identity.module';
import { AdminLocalSessionController, AdminSessionController } from './admin-session.controller';
import { AdminController } from './admin.controller';
import { CasesController } from './cases.controller';
import { CasesRepository } from './cases.repository';
import { CasesService } from './cases.service';
import { AdminGuard } from './admin.guard';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';
import { OperatorAlerts } from './operator-alerts';
import { OperatorSecurity } from './operator-security';
import { OperatorsController } from './operators.controller';
import { Operators } from './operators';

// ADR 0020. Registered only when ADMIN_TOTP_KEY is set; the sign-in route follows the auth mode (none for oidc).
@Module({})
export class AdminModule {
  static register(config: AppConfig): DynamicModule[] {
    if (config.admin === null) return [];
    const signIn = {
      email: { imports: [EmailAuthModule], controllers: [AdminSessionController] },
      local: { imports: [LocalAuthModule], controllers: [AdminLocalSessionController] },
      oidc: { imports: [], controllers: [] },
    }[config.auth.mode];
    return [
      {
        module: AdminModule,
        imports: [InfraModule, AuthModule, IdentityModule, ...signIn.imports],
        controllers: [AdminController, CasesController, OperatorsController, ...signIn.controllers],
        providers: [AdminGuard, AdminRepository, AdminService, Operators, CasesRepository, CasesService, OperatorAlerts, OperatorSecurity],
      },
    ];
  }
}

import { Module } from '@nestjs/common';
import { InfraModule } from '../../../infra/infra.module';
import { AuthAccountsModule } from '../accounts/auth-accounts.module';
import { EmailAuthController } from './email-auth.controller';
import { EmailAuthService } from './email-auth.service';
import { MAIL_PROVIDER, SmtpMailProvider } from './mail-provider';

// Imported by AppModule only when AUTH_MODE=email.
@Module({
  imports: [InfraModule, AuthAccountsModule],
  controllers: [EmailAuthController],
  providers: [EmailAuthService, { provide: MAIL_PROVIDER, useClass: SmtpMailProvider }],
  exports: [EmailAuthService, MAIL_PROVIDER],
})
export class EmailAuthModule {}

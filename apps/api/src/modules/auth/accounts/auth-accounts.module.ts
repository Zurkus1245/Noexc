import { Module } from '@nestjs/common';
import { AuthAccountsRepository } from './auth-accounts.repository';
import { AuthAccounts } from './auth-accounts.service';

// Loaded in every auth mode: an account made by email sign-in is still deleted after a change of mode.
@Module({
  providers: [AuthAccountsRepository, AuthAccounts],
  exports: [AuthAccountsRepository, AuthAccounts],
})
export class AuthAccountsModule {}

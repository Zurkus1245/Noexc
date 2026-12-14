import { Injectable } from '@nestjs/common';
import { AuthAccountsRepository, type Db } from './auth-accounts.repository';

// For identity: account deletion removes the sign-in data of the subject in the same transaction.
@Injectable()
export class AuthAccounts {
  constructor(private readonly repo: AuthAccountsRepository) {}

  erase(tx: Db, subject: string): Promise<void> {
    return this.repo.eraseSubject(tx, subject);
  }

  // Signs the account out everywhere (ADR 0021: on blocking).
  endSessions(tx: Db, subject: string): Promise<void> {
    return this.repo.deleteSessionsOf(tx, subject);
  }
}

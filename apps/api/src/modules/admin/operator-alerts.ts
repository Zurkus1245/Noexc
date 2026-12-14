import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Clock } from '../../common/clock/clock';
import { CLOCK } from '../../common/clock/clock';
import { AppLogger } from '../../common/logging/app-logger';
import { PrismaService } from '../../common/prisma/prisma.service';
import { MAIL_PROVIDER, type MailProvider } from '../auth/email/mail-provider';

export type SecurityEvent = 'sign_in' | 'sign_in_backup_code' | 'backup_codes_regenerated' | 'operator_reset';

const SUBJECTS: Record<SecurityEvent, string> = {
  sign_in: 'Вход в панель',
  sign_in_backup_code: 'Вход в панель по резервному коду',
  backup_codes_regenerated: 'Новые резервные коды',
  operator_reset: 'Сброс кода аутентификатора',
};

// ADR 0023: every operator learns of security events on admin access. The mail names the action, the operator and the
// time — never user data. Without a mail server (development) the event goes to the log only.
@Injectable()
export class OperatorAlerts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    @Inject(CLOCK) private readonly clock: Clock,
    @Optional() @Inject(MAIL_PROVIDER) private readonly mail: MailProvider | null,
  ) {}

  // Never fails the action it reports: a lost alert is logged, the sign-in still happens.
  async security(event: SecurityEvent, actorEmail: string | null): Promise<void> {
    this.logger.info('admin_security_event', { event });
    if (this.mail === null) return;
    const operators = await this.prisma.operator.findMany({ select: { subject: true } });
    const recipients = await this.prisma.emailIdentity.findMany({
      where: { subject: { in: operators.map((row) => row.subject) } },
    });
    const text = `${SUBJECTS[event]}: ${actorEmail ?? 'неизвестный оператор'}, ${this.clock.now().toISOString()}.\nЕсли это были не вы или не ваш коллега, сбросьте доступ.`;
    const results = await Promise.allSettled(
      recipients.map((row) => this.mail?.send({ to: row.email, subject: `GymBro: ${SUBJECTS[event]}`, text })),
    );
    if (results.some((result) => result.status === 'rejected')) this.logger.error('admin_alert_mail_failed', { event });
  }
}

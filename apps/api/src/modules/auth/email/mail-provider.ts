import { Inject, Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { type AppConfig, CONFIG } from '../../../config/config';

// A sign-in request waits for the mail server. The library waits minutes; the phone gives up after 15 seconds, so a
// silent server must become EMAIL_NOT_SENT before that.
const SMTP_STAGE_TIMEOUT_MS = 5_000;

export type MailMessage = { to: string; subject: string; text: string };

export interface MailProvider {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_PROVIDER = Symbol('MAIL_PROVIDER');

// Plain SMTP, so the mail service is a deployment choice (ADR 0017); it must host the data in Russia.
@Injectable()
export class SmtpMailProvider implements MailProvider {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(@Inject(CONFIG) config: AppConfig) {
    if (config.emailAuth === null) throw new Error('Mail settings are required when AUTH_MODE=email');
    this.transport = createTransport({
      url: config.emailAuth.smtpUrl,
      connectionTimeout: SMTP_STAGE_TIMEOUT_MS,
      greetingTimeout: SMTP_STAGE_TIMEOUT_MS,
      socketTimeout: SMTP_STAGE_TIMEOUT_MS,
    });
    this.from = config.emailAuth.mailFrom;
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...message });
  }
}

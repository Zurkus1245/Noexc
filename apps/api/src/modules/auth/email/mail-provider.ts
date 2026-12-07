import { Inject, Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { type AppConfig, CONFIG } from '../../../config/config';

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
    this.transport = createTransport(config.emailAuth.smtpUrl);
    this.from = config.emailAuth.mailFrom;
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...message });
  }
}

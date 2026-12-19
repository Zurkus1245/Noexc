import { type AddressInfo, createServer, type Server, type Socket } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppConfig } from '../../../config/config';
import { SmtpMailProvider } from './mail-provider';

const PHONE_TIMEOUT_MS = 15_000;

describe('SmtpMailProvider', () => {
  let server: Server;
  const sockets = new Set<Socket>();

  // Accepts the connection and never says a word: a hung mail server.
  beforeEach(async () => {
    server = createServer((socket) => {
      sockets.add(socket);
      socket.on('error', () => undefined);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  });

  afterEach(async () => {
    sockets.forEach((socket) => socket.destroy());
    await new Promise((resolve) => server.close(resolve));
  });

  it(
    'gives up on a silent mail server before the phone does',
    async () => {
      const { port } = server.address() as AddressInfo;
      const emailAuth = { signingKeyPem: '', codeSecret: '', smtpUrl: `smtp://127.0.0.1:${port}`, mailFrom: 'no-reply@example.ru' };
      const provider = new SmtpMailProvider({ emailAuth } as AppConfig);
      await expect(provider.send({ to: 'anna@example.ru', subject: 'Code', text: '123456' })).rejects.toThrow();
    },
    PHONE_TIMEOUT_MS,
  );
});

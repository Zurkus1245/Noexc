import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';
import { type AppConfig, CONFIG } from '../../config/config';

const EXTENSIONS_SCHEMA = 'public';

export const searchPath = (schema: string): string => (schema === EXTENSIONS_SCHEMA ? schema : `${schema},${EXTENSIONS_SCHEMA}`);

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(CONFIG) config: AppConfig) {
    // search_path is set on every connection so that raw SQL resolves to the same schema as model queries; public
    // follows it because extensions (pg_trgm for food search) are installed there once per database.
    super({
      adapter: new PrismaPg(
        { connectionString: config.databaseUrl, options: `-c search_path=${searchPath(config.databaseSchema)}` },
        { schema: config.databaseSchema },
      ),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

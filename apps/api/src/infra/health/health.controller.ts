import { Controller, Get } from '@nestjs/common';
import { ApiError } from '../../common/errors/api-error';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Public } from '../../modules/auth/public.decorator';

const SERVICE_UNAVAILABLE_STATUS = 503;

// Probes for the platform: /health = the process answers (restart it if not); /ready = it can serve, the database
// answers (take it out of the balancer if not). Neither says anything about users or data.
@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('health')
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Public()
  @Get('ready')
  async ready(): Promise<{ status: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ApiError(SERVICE_UNAVAILABLE_STATUS, 'NOT_READY', 'The database does not answer');
    }
    return { status: 'ok' };
  }
}

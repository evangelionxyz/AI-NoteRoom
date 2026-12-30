import { resolve } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { NotesModule } from './notes/notes.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [resolve(process.cwd(), '../.env'), resolve(process.cwd(), '.env')],
      ignoreEnvFile: process.env.VERCEL === '1',
      validate: (config: Record<string, string | undefined>) => {
        if (config.NODE_ENV === 'production') {
          const required = ['DATABASE_URL', 'GOOGLE_GEMINI_API', 'JWT_SECRET', 'APP_ACCESS_CODE', 'CORS_ORIGIN'];
          const missing = required.filter((key) => !config[key]);
          if (missing.length > 0) {
            throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
          }
        }
        if (!config.JWT_SECRET && config.NODE_ENV !== 'test') {
          throw new Error('JWT_SECRET must be set before starting the API.');
        }
        return config;
      },
    }),
    AuthModule,
    DatabaseModule,
    AiModule,
    NotesModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useExisting: JwtAuthGuard }],
})
export class AppModule {}

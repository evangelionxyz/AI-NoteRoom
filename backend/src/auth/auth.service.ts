import { timingSafeEqual } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

const DEVELOPMENT_ACCESS_CODE = 'belajar-ai-local';

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  async createSession(accessCode: string): Promise<{ accessToken: string }> {
    const configuredCode = this.config.get<string>('APP_ACCESS_CODE');
    const expectedCode = configuredCode || (
      this.config.get<string>('NODE_ENV') === 'production' ? '' : DEVELOPMENT_ACCESS_CODE
    );

    if (!expectedCode || !this.matches(accessCode, expectedCode)) {
      throw new UnauthorizedException('Kode akses tidak valid.');
    }

    const accessToken = await this.jwt.signAsync(
      { sub: 'shared-demo-user' },
      { expiresIn: '8h', issuer: 'ai-notes-api' },
    );
    return { accessToken };
  }

  private matches(candidate: string, expected: string): boolean {
    const candidateBytes = Buffer.from(candidate);
    const expectedBytes = Buffer.from(expected);
    return candidateBytes.length === expectedBytes.length && timingSafeEqual(candidateBytes, expectedBytes);
  }
}

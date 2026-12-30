import { Body, Controller, Post } from '@nestjs/common';
import { CreateSessionDto } from './create-session.dto';
import { Public } from './public.decorator';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('session')
  createSession(@Body() body: CreateSessionDto) {
    return this.auth.createSession(body.accessCode);
  }
}

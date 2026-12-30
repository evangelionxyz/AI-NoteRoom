import { Body, Controller, Post } from '@nestjs/common';
import { AiDraftDto } from './ai-draft.dto';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('draft')
  createDraft(@Body() body: AiDraftDto) {
    return this.ai.createDraft(body);
  }
}

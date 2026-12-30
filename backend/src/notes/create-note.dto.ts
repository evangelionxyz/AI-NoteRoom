import { ArrayMaxSize, IsArray, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { AI_NOTE_CATEGORIES } from '../ai/ai-normalizer';

export class CreateNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1200)
  summary!: string;

  @IsIn(AI_NOTE_CATEGORIES)
  category!: (typeof AI_NOTE_CATEGORIES)[number];

  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(32, { each: true })
  tags!: string[];
}

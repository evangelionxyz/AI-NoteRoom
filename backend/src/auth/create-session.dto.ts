import { IsString, Length } from 'class-validator';

export class CreateSessionDto {
  @IsString()
  @Length(8, 128)
  accessCode!: string;
}

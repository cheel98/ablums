import { IsNotEmpty, IsString } from 'class-validator';

export class AccessLoginDto {
  @IsString()
  @IsNotEmpty()
  password: string;
}

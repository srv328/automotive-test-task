import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

const normalizeNumber = ({ value }: { value?: string | number }) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  return Number(value);
};

export class ListItemsDto {
  @IsOptional()
  @Transform(normalizeNumber)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;

  @IsOptional()
  @Transform(normalizeNumber)
  @IsInt()
  @Min(0)
  offset?: number;
}

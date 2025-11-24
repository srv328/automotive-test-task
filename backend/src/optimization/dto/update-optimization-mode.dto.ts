import { IsIn } from 'class-validator';
import type { OptimizationMode } from '../optimization-mode.service';

export class UpdateOptimizationModeDto {
  @IsIn(['enabled', 'disabled'])
  mode: OptimizationMode;
}

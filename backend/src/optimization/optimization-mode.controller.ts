import { Body, Controller, Get, Patch } from '@nestjs/common';
import { OptimizationModeService } from './optimization-mode.service';
import { UpdateOptimizationModeDto } from './dto/update-optimization-mode.dto';

@Controller('optimization-mode')
export class OptimizationModeController {
  constructor(
    private readonly optimizationModeService: OptimizationModeService,
  ) {}

  @Get()
  getMode() {
    return { mode: this.optimizationModeService.getMode() };
  }

  @Patch()
  updateMode(@Body() dto: UpdateOptimizationModeDto) {
    const mode = this.optimizationModeService.setMode(dto.mode);
    return { mode };
  }
}

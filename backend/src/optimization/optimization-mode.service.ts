import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type OptimizationMode = 'enabled' | 'disabled';

@Injectable()
export class OptimizationModeService {
  private mode: OptimizationMode;

  constructor(private readonly configService: ConfigService) {
    this.mode =
      configService.get<string>('OPTIMIZATION_MODE', 'enabled') === 'disabled'
        ? 'disabled'
        : 'enabled';
  }

  getMode(): OptimizationMode {
    return this.mode;
  }

  setMode(mode: OptimizationMode): OptimizationMode {
    this.mode = mode;
    return this.mode;
  }
}

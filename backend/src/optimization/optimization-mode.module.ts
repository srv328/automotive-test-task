import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { OptimizationModeService } from './optimization-mode.service';
import { OptimizationModeController } from './optimization-mode.controller';

@Module({
  imports: [ConfigModule],
  providers: [OptimizationModeService],
  controllers: [OptimizationModeController],
  exports: [OptimizationModeService],
})
export class OptimizationModeModule {}

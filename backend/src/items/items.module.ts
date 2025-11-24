import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ItemsService } from './items.service';
import { ItemsController } from './items.controller';
import { Item } from './entities/item.entity';
import { OptimizationModeModule } from '../optimization/optimization-mode.module';

@Module({
  imports: [TypeOrmModule.forFeature([Item]), OptimizationModeModule],
  controllers: [ItemsController],
  providers: [ItemsService],
})
export class ItemsModule {}

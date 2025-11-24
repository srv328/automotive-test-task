import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindManyOptions, Repository } from 'typeorm';
import { Item } from './entities/item.entity';
import { ListItemsDto } from './dto/list-items.dto';
import { OptimizationModeService } from '../optimization/optimization-mode.service';

@Injectable()
export class ItemsService {
  private cachedTotal: number | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_TTL = 5000; // 5 секунд

  constructor(
    @InjectRepository(Item)
    private readonly itemsRepository: Repository<Item>,
    private readonly optimizationModeService: OptimizationModeService,
  ) {}

  async findAll(query: ListItemsDto) {
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const optimizationEnabled =
      this.optimizationModeService.getMode() === 'enabled';

    const queryOptions: FindManyOptions<Item> = {
      order: { id: 'ASC' },
      take: limit,
      skip: offset,
    };

    if (optimizationEnabled) {
      queryOptions.select = {
        id: true,
        name: true,
        createdAt: true,
      };

      const now = Date.now();
      let total: number;

      if (
        this.cachedTotal !== null &&
        now - this.cacheTimestamp < this.CACHE_TTL
      ) {
        total = this.cachedTotal;
      } else {
        total = await this.itemsRepository.count();
        this.cachedTotal = total;
        this.cacheTimestamp = now;
      }

      const items = await this.itemsRepository.find(queryOptions);

      return {
        meta: {
          total,
          limit,
          offset,
          optimizationMode: this.optimizationModeService.getMode(),
        },
        data: items,
      };
    }

    const [items, total] =
      await this.itemsRepository.findAndCount(queryOptions);

    return {
      meta: {
        total,
        limit,
        offset,
        optimizationMode: this.optimizationModeService.getMode(),
      },
      data: items,
    };
  }
}

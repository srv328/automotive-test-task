import { Controller, Get, Query } from '@nestjs/common';
import { ItemsService } from './items.service';
import { ListItemsDto } from './dto/list-items.dto';

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  findAll(@Query() query: ListItemsDto) {
    return this.itemsService.findAll(query);
  }
}

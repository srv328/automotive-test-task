import { Item } from '../items/entities/item.entity';
import { AppDataSource } from '../../data-source';

const TARGET_COUNT = 50000;
const BATCH_SIZE = 1000;

async function seedItems() {
  const dataSource = await AppDataSource.initialize();
  const repository = dataSource.getRepository(Item);
  const existing = await repository.count();

  if (existing >= TARGET_COUNT) {
    console.log(
      `Items table already has ${existing} records. Nothing to seed.`,
    );
    await dataSource.destroy();
    return;
  }

  let currentIndex = existing;

  while (currentIndex < TARGET_COUNT) {
    const remaining = TARGET_COUNT - currentIndex;
    const take = Math.min(BATCH_SIZE, remaining);
    const batch = Array.from({ length: take }).map((_, idx) => ({
      name: `Item ${currentIndex + idx + 1}`,
    }));

    await repository
      .createQueryBuilder()
      .insert()
      .into(Item)
      .values(batch)
      .execute();

    currentIndex += take;
    console.log(`Inserted ${currentIndex}/${TARGET_COUNT} items...`);
  }

  await dataSource.destroy();
}

seedItems()
  .then(() => {
    console.log('Seeding finished successfully');
  })
  .catch((error) => {
    console.error('Failed to seed items', error);
    process.exitCode = 1;
  });

import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateItemsTable1732406400000 implements MigrationInterface {
  name = 'CreateItemsTable1732406400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "items" (
        "id" SERIAL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_items_created_at" ON "items" ("created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_items_created_at"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "items"`);
  }
}

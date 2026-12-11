import fs from 'fs';
import path from 'path';
import { initDatabase } from '../config/db';
import { initRedis } from '../config/redis';
import { seedDatabase } from './seed';

export async function bootstrapInfrastructure(inMemoryTest = false) {
  const db = await initDatabase(inMemoryTest);
  await initRedis();

  const localSchema = path.resolve(__dirname, 'schema.sql');
  const srcSchema = path.resolve(process.cwd(), 'src', 'db', 'schema.sql');
  const schemaPath = fs.existsSync(localSchema) ? localSchema : srcSchema;
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await db.exec(schemaSql);

  await seedDatabase();
}

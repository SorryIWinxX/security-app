import { DataSource } from 'typeorm';
import { databaseOptions } from '../database/database-options';
import { resetSampleData } from '../sample-data/reset-sample-data';

async function main(): Promise<void> {
  const dataSource = await new DataSource(databaseOptions()).initialize();
  try {
    await resetSampleData(dataSource);
    console.log('Sample data restored.');
  } finally {
    await dataSource.destroy();
  }
}

void main();

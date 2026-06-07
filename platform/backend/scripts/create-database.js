/**
 * ایجاد دیتابیس tabrizi در PostgreSQL (یک‌بار اجرا کنید)
 * استفاده: node scripts/create-database.js
 *
 * اگر خطای احراز هویت گرفتید، پسورد را در فایل .env در DATABASE_URL اصلاح کنید.
 */
const { Client } = require('pg');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL در .env یافت نشد.');
  process.exit(1);
}

const parsed = new URL(url.replace('postgresql://', 'http://'));
const dbName = parsed.pathname.replace(/^\//, '').split('?')[0] || 'tabrizi';
const adminUrl = url.replace(`/${dbName}`, '/postgres');

async function main() {
  const client = new Client({ connectionString: adminUrl });
  try {
    await client.connect();
    const exists = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (exists.rowCount > 0) {
      console.log(`دیتابیس "${dbName}" از قبل وجود دارد.`);
      return;
    }
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`دیتابیس "${dbName}" با موفقیت ساخته شد.`);
  } catch (err) {
    console.error('خطا:', err.message);
    console.error(
      '\nپسورد postgres را در فایل backend/.env داخل DATABASE_URL درست کنید.',
    );
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();

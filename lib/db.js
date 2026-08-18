import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.warn('DATABASE_URL chưa được cấu hình. Xem README.md để biết cách thiết lập Neon Postgres.');
}

const sql = neon(process.env.DATABASE_URL);

export default sql;

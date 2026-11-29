// Runs when the production container starts, before the server. Development
// goes through scripts/db.mjs instead, which also manages the local database.
import { migrate } from './lib/migrate.mjs';

const applied = await migrate(process.env.DATABASE_URL);
console.log(applied ? `Applied ${applied} migration(s)` : 'Schema up to date');

# cohort-10-mern-21931-iqra
Cohort 10 — MERN (NodeJS+ReactJS) assignment for Iqra Amin

## Database setup

Create the database, then apply the schema and refresh-token migration in order:

Replace `your_mysql_username` with your actual MySQL username.

```sh
mysql -u your_mysql_username -p -e "CREATE DATABASE IF NOT EXISTS notes_app;"
mysql -u your_mysql_username -p notes_app < backend/database/schema.sql
mysql -u your_mysql_username -p notes_app < backend/database/migrations/001_create_refresh_tokens.sql
```

For an existing `notes_app` database, apply only the additive refresh-token migration:

```sh
mysql -u your_mysql_username -p notes_app < backend/database/migrations/001_create_refresh_tokens.sql
```

The migration uses `CREATE TABLE IF NOT EXISTS`, so it can be rerun without replacing existing user or note data. The backend does not apply database migrations automatically.

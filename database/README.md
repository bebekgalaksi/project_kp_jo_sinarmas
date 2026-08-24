# Database Directory

This directory contains T-SQL schema and seed data for MSSQL Server.

## Files

- `init_mssql.sql` — Complete MSSQL schema (translated from PostgreSQL) + seed data. Created in **Step 2** of the migration.

## Connection Details

| Parameter | Value                                    |
| --------- | ---------------------------------------- |
| Host      | `127.0.0.1`                            |
| Port      | `1433`                                 |
| Database  | `sinarmas_integrated`                  |
| User      | `sqladmin`                             |
| Container | `sql1` (Docker, running independently) |

## Note

The original PostgreSQL schema is preserved at the project root: `init_combined.sql`

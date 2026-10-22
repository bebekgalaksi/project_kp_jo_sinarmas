#!/bin/bash
set -e

# Start SQL Server in background
/opt/mssql/bin/sqlservr &
pid=$!

echo "Waiting for SQL Server to be ready..."
for i in {1..60}; do
  if /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "${MSSQL_SA_PASSWORD:-$DB_PASSWORD}" -C -Q "SELECT 1" &>/dev/null; then
    echo "SQL Server is ready!"
    break
  fi
  sleep 2
done

# Check if fittowork_db exists
DB_EXISTS=$(/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "${MSSQL_SA_PASSWORD:-$DB_PASSWORD}" -C -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.databases WHERE name = 'fittowork_db'" 2>/dev/null | tr -d '[:space:]')

if [ "$DB_EXISTS" != "1" ]; then
  echo "Database fittowork_db not found. Initializing database..."
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "${MSSQL_SA_PASSWORD:-$DB_PASSWORD}" -C -i /mssql-server-setup-scripts.d/01_dump.sql
  # Setup login untuk docker environment
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "${MSSQL_SA_PASSWORD:-$DB_PASSWORD}" -C -Q "
    IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'${DB_USER}')
      CREATE LOGIN [${DB_USER}] WITH PASSWORD = N'${DB_PASSWORD}', CHECK_POLICY = OFF, DEFAULT_DATABASE = [fittowork_db];
    ELSE
      ALTER LOGIN [${DB_USER}] WITH PASSWORD = N'${DB_PASSWORD}';
    ALTER AUTHORIZATION ON DATABASE::[fittowork_db] TO [${DB_USER}];
  "
  echo "Database initialized successfully!"
else
  echo "Database fittowork_db already exists."
fi

wait $pid

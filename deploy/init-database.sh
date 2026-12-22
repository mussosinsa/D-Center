# The MariaDB entrypoint already provisions the database and app account.
test -r /opt/dcenter/import.sql
test -r /opt/dcenter/quartz.sql
{
    printf '%s\n' "SET SESSION sql_mode = 'NO_ENGINE_SUBSTITUTION';"
    sed '1,/^USE flamingo2;/d' /opt/dcenter/import.sql
    cat /opt/dcenter/quartz.sql
} | docker_process_sql --database=flamingo2

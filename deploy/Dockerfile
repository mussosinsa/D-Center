FROM mariadb:10.11 AS database
RUN install -d -m 0755 /opt/dcenter
COPY --chmod=644 flamingo2-web/src/main/resources/import.sql /opt/dcenter/import.sql
COPY --chmod=644 flamingo2-web/src/main/resources/quartz/tables_mysql_innodb.sql /opt/dcenter/quartz.sql
COPY --chmod=644 deploy/init-database.sh /docker-entrypoint-initdb.d/10-dcenter.sh

FROM tomcat:9.0-jdk11-temurin AS flamingo
ARG MODULE
COPY flamingo2-${MODULE}/target/flamingo2-${MODULE}-2.0.0.war /tmp/flamingo.war
COPY --chmod=755 deploy/flamingo-entrypoint.sh /usr/local/bin/flamingo-entrypoint
RUN umask 027 && mkdir -p webapps/ROOT working license conf/Catalina/localhost && \
    (cd webapps/ROOT && jar xf /tmp/flamingo.war) && \
    rm /tmp/flamingo.war && \
    chown -R 10001:10001 webapps/ROOT logs temp work working license conf/Catalina
ENV FLAMINGO_MODULE=${MODULE}
USER 10001:10001
ENTRYPOINT ["/usr/local/bin/flamingo-entrypoint"]
CMD ["catalina.sh", "run"]

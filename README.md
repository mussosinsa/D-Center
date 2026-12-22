## Flamingo

Flamingo is a Big Data platform based on Apache Hadoop Ecosystem. It provides a Big Data infrastructure environment that is easy to use and helps focus on analysis and development. Flamingo also provides an environment for diverse users to collaborate.

![Flamingo 2](images/1.png)
![Flamingo 2](images/2.png)
![Flamingo 2](images/3.png)
![Flamingo 2](images/4.png)
![Flamingo 2](images/5.png)
![Flamingo 2](images/6.png)
![Flamingo 2](images/7.png)
![Flamingo 2](images/8.png)
![Flamingo 2](images/9.png)
![Flamingo 2](images/10.png)

### License

* Community License : GPL v3 (A license from the GPL v3 is being changed to the Apache License)


### 운영 가이드

- [설치 및 운영 가이드 (Java 11)](OPERATION_GUIDE.md)

### System requirements

* JDK 11 and Maven
* Apache Tomcat and MySQL for the Flamingo web application and collector
* Docker Compose for the D-Center integration dashboard

### D-Center integrated operations

The [integration dashboard](integrations/dashboard/README.md) connects Ceph,
OpenMetadata, and Apache Superset. Run it from the repository root with
`docker compose up -d --build --wait`. The collector uses
`WEB-INF/storage-clusters.properties` to select object storage endpoints.

The existing database table `FL_CL_HDFS` is retained for compatibility.
The collector writes object-storage measurements there. Existing data is not migrated or dropped.

See the [Docker Compose operations guide](deploy/README.md) for the Flamingo
web, collector, system-agent, and MariaDB deployment profile.

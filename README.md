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

### System Requirement

* JDK 11 or higher
* Apache Tomcat 7 or higher
* Apache Hadoop 2.0 or higher
* Apache Hive 0.13 or higher
* MySQL 5.1 or higher
* node.js
* R 3.0
* Apache HAWQ 1.0 or higher

### Features

* HDFS Management
  * HDFS Browser
  * Audit
* Integration with RStudion
  * SSO with RStudio
  * RHive & RHadoop
** Monitoring
  * Resource Manager
  * Namenode and Datanode
  * Cluster Node
  * YARN Application
    * Force Kill
    * Queue Management
  * Application Log
  * MapReduce Job
* Pivotal HAWQ
  * HAWQ Query Editor
  * Database & Table Management
  * Role Management
  * Query Executor
* Apache Hive
  * Hive Query Editor
  * Database & Table Management
  * Hive Metastore Integration
  * Query Executor
* Apache Pig
* Workflow Designer
  * MapReduce
  * Hive QL
  * Pig Latin
  * Spark
  * Java
  * Python
  * Mahout
  * Ankus
  * ETL
  * UIMA
  * Parallel Join/Fork
* Batch Scheduler
* Archive
  * YARN Application
  * MapReduce Job
* System Management
  * Menu Management
  * User Management
  * Permission Management
  * Apache HAWQ User Management

### D-Center integrated operations

The [integration dashboard](integrations/dashboard/README.md) provides a separate
web UI for Ceph Dashboard, OpenMetadata, and Apache Superset status and navigation.

Run it from the repository root with `docker compose up -d --build --wait`.

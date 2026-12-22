# D-Center Docker Compose 운영

저장소 루트에서 실행합니다. Docker Engine, Docker Compose v2.30 이상, Java 11, Maven이 필요합니다.

## 대시보드 실행

```sh
docker compose up -d --build --wait
```

기본 주소는 `http://127.0.0.1:3000/`입니다. Ceph Dashboard, OpenMetadata, Superset은 기존 서비스에 연결합니다. 서비스별 주소와 토큰은 [연결 가이드](../integrations/dashboard/README.md)에 따라 지정합니다.

## Flamingo 웹·수집기·시스템 에이전트·DB 실행

```sh
mvn -B -DskipTests clean package
(
  umask 077
  mkdir -p deploy/secrets
  for name in db-password db-root-password; do
    if [ ! -e "deploy/secrets/$name" ]; then
      openssl rand -hex 24 > "deploy/secrets/$name"
      chmod 0444 "deploy/secrets/$name"
    fi
  done
)
docker compose --profile flamingo up -d --build --wait
docker compose --profile flamingo ps
```

Tomcat 이미지는 위에서 빌드한 WAR를 사용합니다. 비밀번호 파일은 접근이 제한된 디렉터리에 보관하며 MariaDB와 비루트 컨테이너에 읽기 전용으로 마운트합니다. 비밀번호 파일과 운영 환경 파일은 Git 및 Docker 빌드 컨텍스트에 포함되지 않습니다.

- 웹 기본 주소는 `http://127.0.0.1:8090/`입니다. `FLAMINGO_WEB_PORT`로 포트를 변경할 수 있습니다. 대시보드 포트는 `DCENTER_PORT`로 변경합니다.
- DB, 수집기, 시스템 에이전트는 Compose 내부 네트워크에서만 접근할 수 있습니다. 웹에서 Linux 계정을 변경하는 시스템 에이전트 기능은 이 컨테이너 프로필에서 비활성화합니다.
- `deploy/flamingo.env.example`을 `deploy/flamingo.env`로 복사하고 `DCENTER_CEPH_RGW_ENDPOINT`를 지정하면 수집기가 해당 Ceph 클러스터의 용량을 수집합니다. 대시보드 환경 파일에 같은 클러스터의 Ceph Dashboard API와 조회 토큰을 설정해야 합니다.
- DB는 새 볼륨에만 애플리케이션 스키마와 Quartz 테이블을 초기화합니다. 운영 데이터는 `dcenter-database` 볼륨에 저장됩니다. 기존 볼륨의 비밀번호를 변경할 때는 DB 계정과 비밀번호 파일을 함께 갱신해야 합니다.
- 기존 Flamingo 라이선스 검증 구현에 따라 웹 로그인 가능 여부가 결정됩니다. 현재 소스의 라이선스 서비스는 검증 결과로 `false`를 반환하므로 웹이 시작되어도 라이선스 화면에서 로그인 절차가 막힙니다. 대시보드 서비스는 별도 기본 주소에서 이용할 수 있습니다.

## 운영 명령

```sh
docker compose --profile flamingo ps
docker compose --profile flamingo logs --tail=100 -f web collector system-agent
docker compose --profile flamingo up -d --force-recreate --wait
docker compose --profile flamingo down
```

코드 변경 시 Maven으로 WAR를 다시 빌드한 후 `up -d --build --wait`를 실행합니다. 운영 중지 시 기본 `down`은 DB 볼륨을 보존합니다. 외부 서비스를 실제로 연결한 뒤 대시보드에서 상태를 확인하고 수집기 로그에서 Ceph 수집 결과를 확인하세요.

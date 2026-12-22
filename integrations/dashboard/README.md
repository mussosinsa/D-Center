# D-Center 통합 운영 대시보드

Ceph Dashboard, OpenMetadata, Apache Superset의 연결 상태를 한 화면에서 확인하고 원본 UI를 엽니다. 사용자 로그인, 권한, 버전에 따른 기능은 각 서비스에서 관리합니다. 예를 들어 풀과 OSD 변경은 Ceph Dashboard, 수집과 계보 관리는 OpenMetadata, SQL Lab과 차트 편집은 Superset에서 수행합니다. 통합 화면은 세 서비스의 설정과 데이터를 수정하지 않습니다.

## Docker Compose로 배포

Docker Engine과 Docker Compose v2.30 이상이 필요합니다. 저장소 루트에서 다음 명령을 실행합니다.

```sh
(umask 077; cp -n integrations/dashboard/dashboard.env.example integrations/dashboard/dashboard.env)
```

`integrations/dashboard/dashboard.env`에 실제 서비스 주소와 필요한 토큰을 입력합니다. 파일은 Git과 이미지 빌드 컨텍스트에서 제외됩니다. 공백이나 기호가 있는 값에도 따옴표를 붙이지 않습니다. 설정 파일 없이 실행하면 연결 주소가 비어 있는 통합 화면이 열립니다.

```sh
docker compose up -d --build --wait
docker compose ps
curl --fail --silent --show-error http://127.0.0.1:3000/api/config
```

브라우저에서 `http://127.0.0.1:3000/`을 엽니다. Compose는 통합 대시보드를 배포하며, 이미 실행 중인 Ceph Dashboard, OpenMetadata, Apache Superset에 연결합니다. `*_UI_URL`은 사용자 브라우저에서, `*_API_URL`은 컨테이너에서 접근 가능해야 합니다. 컨테이너에서 `127.0.0.1`은 대시보드 컨테이너 자체를 가리킵니다.

호스트 포트가 사용 중이면 `DCENTER_PORT=3001 docker compose up -d --build --wait`처럼 변경할 수 있습니다. 기본 호스트 바인딩은 루프백입니다. 팀에 제공할 경우 인증과 TLS가 구성된 리버스 프록시 뒤에 배치합니다. 다른 바인딩이 필요한 환경에서는 `DCENTER_BIND_ADDRESS`를 지정합니다.

### 운영 명령

| 작업 | 명령 |
| --- | --- |
| 상태 확인 | `docker compose ps` |
| 로그 확인 | `docker compose logs --tail=100 -f dashboard` |
| 주소 또는 토큰 변경 적용 | `docker compose up -d --force-recreate --wait dashboard` |
| 기반 이미지 및 코드 갱신 | `docker compose build --pull dashboard` 후 `docker compose up -d --wait` |
| 중지 및 컨테이너 제거 | `docker compose down` |

Compose 헬스체크는 대시보드의 설정 API 응답을 확인합니다. 연결 서비스의 상태는 대시보드에서 확인합니다. 내부 CA 파일이 필요하면 Compose 오버라이드에서 `dashboard` 서비스에 PEM 파일을 읽기 전용으로 마운트하고, 아래의 `*_CA_FILE`에 해당 **컨테이너 내부 경로**를 지정합니다.

### 연결 설정

| 설정 | 역할 |
| --- | --- |
| `CEPH_UI_URL`, `OPENMETADATA_UI_URL`, `SUPERSET_UI_URL` | 사용자 브라우저에서 접근 가능한 웹 주소 |
| `CEPH_API_URL`, `OPENMETADATA_API_URL`, `SUPERSET_API_URL` | 통합 서버에서 접근 가능한 별도의 API 기본 주소. 경로 접두사가 있으면 포함합니다. 생략하면 UI 링크만 활성화됩니다. |
| `CEPH_TOKEN`, `OPENMETADATA_TOKEN`, `SUPERSET_TOKEN` | 상태 요청에 필요한 경우 주입하는 최소 권한 Bearer 토큰. 토큰을 전송할 API는 HTTPS를 사용해야 합니다. |
| `CEPH_CA_FILE`, `OPENMETADATA_CA_FILE`, `SUPERSET_CA_FILE` | 내부 CA가 필요한 경우 추가할 PEM 파일 |

상태 확인 경로는 Ceph `/api/health/minimal`, OpenMetadata `/api/v1/system/version`, Superset `/health`입니다. 인증이 필요한 Ceph Dashboard에서는 조회 권한이 있는 계정의 Dashboard API JWT를 주입합니다. 토큰의 발급과 갱신은 대상 환경에서 관리합니다. 상태 요청이 로그인 페이지로 리디렉션되면 API 기본 주소와 인증 설정을 확인하세요.

## Flamingo 웹·수집기·시스템 에이전트 연결

1. 저장소 루트에서 Compose 대시보드를 빌드하고 시작하세요. Ceph Dashboard URL과 조회 권한이 있는 토큰을 지정합니다. 카탈로그 및 분석 서버의 UI/API 주소도 지정합니다.
2. `flamingo2-web`의 Tomcat 프로세스에 `DCENTER_DASHBOARD_URL`을 지정하세요. 예를 들어 Compose와 Tomcat이 같은 호스트에서 동작하면 `http://127.0.0.1:3000`을 사용합니다. 환경변수 대신 웹 WAR의 `WEB-INF/config.properties`에서 `integration.dashboard.url`을 설정할 수 있습니다. 웹 메뉴의 **대시보드**에서 통합 상태 화면을 엽니다. 통합 화면과 상태 API는 Flamingo 로그인 뒤에서 동작하며, 서비스별 관리 기능은 기존 권한으로 원본 UI에서 엽니다.
3. Ceph 용량을 기존 수집기에 저장하려면 시스템 에이전트 프로세스에도 해당 클러스터의 `DCENTER_DASHBOARD_URL`을 지정하고 `DCENTER_CEPH_RGW_ENDPOINT`에 수집기의 오브젝트 스토리지 설정과 동일한 RGW URL을 지정하세요. 이 값은 **RGW 주소**이며 `CEPH_API_URL`은 **Ceph Dashboard 주소**입니다. RGW 주소가 일치하는 항목만 해당 클러스터의 원시 용량을 사용합니다. 여러 클러스터를 수집할 때는 클러스터마다 해당 클러스터를 조회하는 대시보드와 에이전트를 연결하세요.
4. 수집기의 `WEB-INF/storage-clusters.properties`에 해당 에이전트 주소와 RGW 주소를 지정하고 해당 클러스터의 `object.storage.enabled`를 켜세요. 수집기는 시스템 에이전트의 기존 RPC를 사용해 전체·사용·남은 원시 용량을 기존 스토리지 저장소에 기록합니다. Ceph 응답이 없거나 유효하지 않으면 해당 수집 주기의 용량 기록을 건너뜁니다.

웹 모듈과 에이전트에는 Ceph Dashboard 토큰이 필요하지 않습니다. Compose 대시보드가 토큰을 보관하고 상태 조회에 사용합니다. 웹에서 보이는 용량은 클러스터 전체 원시 용량입니다. 버킷별 사용량은 별도 지표가 필요합니다.

## 데이터 연결

- Ceph RGW에서 필요한 버킷과 전용 읽기 자격 증명을 준비합니다. 카탈로그 수집을 위해 OpenMetadata 배포 버전의 S3 커넥터가 RGW의 사용자 지정 S3 엔드포인트를 지원하는지 확인하고, 지원하는 경우 해당 엔드포인트와 버킷을 지정합니다.
- RGW 데이터를 Superset에서 쿼리하려면 Trino 같은 SQL 엔진에 Ceph RGW 엔드포인트를 사용하는 카탈로그와 테이블을 구성한 후, Superset의 데이터베이스 연결에 그 SQL 엔진을 등록합니다. RGW API의 상태 확인과 SQL 연결은 각각 별도로 동작합니다.
- Superset의 차트와 대시보드를 카탈로그에 수집하려면 OpenMetadata의 Superset 커넥터에 Superset 기본 주소와 수집 전용 계정을 지정합니다. 데이터셋 계보에는 같은 SQL 엔진을 OpenMetadata의 데이터베이스 서비스로도 등록합니다. 커넥터 옵션과 지원 범위는 배포 버전에 따릅니다.
- 세 서비스 간 통합 로그인은 각 서비스가 지원하는 인증 방식에 맞춰 공통 ID 공급자를 구성합니다. 통합 화면은 세션이나 자격 증명을 전달하지 않습니다.

## 검증

```sh
cd integrations/dashboard
python3 -m unittest discover -s tests -v
node --check static/main.js
```

HTTP 테스트는 로컬 모의 서비스로 상태 및 설정 응답, 경고와 용량 표시용 데이터, 인증 오류와 리디렉션 처리를 검증합니다. 실제 데이터 수집, SQL 엔진, 통합 로그인은 서비스 주소와 자격 증명이 준비된 환경에서 별도로 검증합니다.

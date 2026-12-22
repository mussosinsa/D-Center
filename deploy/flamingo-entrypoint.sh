#!/usr/bin/env bash
set -euo pipefail
umask 027

config="$CATALINA_HOME/webapps/ROOT/WEB-INF/config.properties"
case "$FLAMINGO_MODULE" in
    web|collector)
        password="$(cat /run/secrets/dcenter_db_password)"
        if [[ ! "$password" =~ ^[a-fA-F0-9]{32,}$ ]]; then
            echo 'Database password file must contain at least 32 hexadecimal characters' >&2
            exit 1
        fi
        sed -i \
            -e 's|^jdbc.url=.*|jdbc.url=jdbc:mysql://db:3306/flamingo2?useUnicode=true\&characterEncoding=UTF8\&zeroDateTimeBehavior=convertToNull\&useSSL=false|' \
            -e 's/^jdbc.username=.*/jdbc.username=dcenter/' \
            -e "s/^jdbc.password=.*/jdbc.password=$password/" "$config"
        unset password
        ;;
esac

if [[ "$FLAMINGO_MODULE" == web ]]; then
    # This container runs without OS account administration privileges.
    sed -i 's/^user.system.agent.apply=.*/user.system.agent.apply=false/' "$config"
fi

if [[ "$FLAMINGO_MODULE" == collector ]]; then
    cluster_config="$CATALINA_HOME/webapps/ROOT/WEB-INF/storage-clusters.properties"
    if [[ "${DCENTER_CEPH_RGW_ENDPOINT:-}" == *$'\n'* || "${DCENTER_CEPH_RGW_ENDPOINT:-}" == *$'\r'* ]]; then
        echo 'RGW URL must be a single line' >&2
        exit 1
    fi
    sed -i '/^default\.object\./d; /^default\.web\./d' "$cluster_config"
    {
        printf '%s\n' 'default.web.address=web' 'default.web.port=8080'
        printf '%s\n' 'default.object.agent.address=system-agent' 'default.object.agent.port=8080'
        printf '%s\n' 'default.object.storage.provider=ceph'
        if [[ -n "${DCENTER_CEPH_RGW_ENDPOINT:-}" ]]; then
            printf '%s\n' 'default.object.storage.enabled=true'
            printf 'default.object.storage.endpoint=%s\n' "$DCENTER_CEPH_RGW_ENDPOINT"
        else
            printf '%s\n' 'default.object.storage.enabled=false'
        fi
    } >> "$cluster_config"
fi

exec "$@"

"""Evaluate the dependency map from infra-monitor.html using collected measurements."""

from collections import deque
from datetime import datetime, timezone
from math import isfinite


def metric(key, label, unit, warn=None, critical=None, low=False):
    return key, label, unit, warn, critical, low


def up(key, label):
    return metric(key, label, "", critical=0, low=True)


# Dependencies point from the consumer to the component it requires.
NODES = {
    "client": ("외부 접속", "서비스 경로", ("ingress",), (
        up("up", "접속"), metric("latency", "응답 시간", "ms", 1500, 5000))),
    "ingress": ("Ingress", "서비스 경로", ("svc", "net"), (
        metric("success", "성공률", "%", 99, 95, True), metric("p95", "p95 지연", "ms", 1000, 3000))),
    "svc": ("Service", "서비스 경로", ("proxy",), (metric("ready", "가용 Pod", "%", 99, 34, True),)),
    "proxy": ("프록시 사이드카", "서비스 경로", ("app", "node"), (
        metric("ready", "준비 상태", "%", 99, 34, True), metric("restarts", "재시작(10분)", "회", 1, 3))),
    "app": ("앱 컨테이너", "서비스 경로", ("cache", "db", "pvc", "node"), (
        metric("ready", "준비 상태", "%", 99, 34, True), metric("p95", "p95 지연", "ms", 800, 2000),
        metric("mem", "메모리 사용률", "%", 80, 95), metric("restarts", "재시작(10분)", "회", 1, 3))),
    "cache": ("캐시 컨테이너", "데이터·수집", ("node",), (
        metric("ready", "준비 상태", "%", 99, 34, True), metric("mem", "메모리 사용률", "%", 85, 95))),
    "pvc": ("데이터 볼륨", "데이터·수집", ("storage",), (metric("used", "사용률", "%", 80, 92),)),
    "logs": ("로그 볼륨", "데이터·수집", ("node",), (metric("used", "디스크 사용률", "%", 80, 92),)),
    "agent": ("로그 에이전트", "데이터·수집", ("logs", "logdb", "node"), (
        metric("ready", "준비 상태", "%", 99, 34, True), metric("retry", "전송 재시도", "/s", 1, 20))),
    "db": ("데이터베이스", "데이터·수집", ("storage", "net"), (
        up("up", "접속"), metric("conn", "연결 사용률", "%", 80, 95), metric("tx", "최장 트랜잭션", "s", 10, 60))),
    "prom": ("Prometheus", "데이터·수집", ("net",), (
        up("up", "수집기"), metric("targets", "수집 대상 응답", "%", 95, 70, True))),
    "logdb": ("로그 저장소", "데이터·수집", ("storage", "net"), (up("up", "접속"),)),
    "api": ("Kubernetes API 서버", "플랫폼", ("net",), (up("up", "접속"), metric("p99", "p99 지연", "ms", 1000, 4000))),
    "node": ("kubelet · 노드", "플랫폼", ("server", "net"), (
        up("ready", "Ready"), metric("cpu", "CPU 사용률", "%", 85, 95), metric("mem", "메모리 사용률", "%", 85, 95))),
    "env": ("온습도 센서", "물리 인프라", (), (metric("temp", "온도", "℃", 27, 32), metric("hum", "습도", "%", 70, 80))),
    "power": ("UPS · 전원", "물리 인프라", (), (up("mains", "상용 전원"),
        metric("battery", "배터리 잔량", "%", 60, 30, True), metric("load", "부하율", "%", 75, 90))),
    "server": ("물리 서버", "물리 인프라", ("power", "env"), (
        up("up", "BMC 응답"), metric("temp", "CPU 온도", "℃", 80, 90))),
    "net": ("네트워크 스위치", "물리 인프라", ("power",), (
        metric("loss", "패킷 손실", "%", 1, 10), metric("err", "포트 오류", "/s", 5, 100))),
    "storage": ("스토리지", "물리 인프라", ("power", "env", "net"), (
        metric("latency", "I/O 지연", "ms", 20, 60), metric("used", "사용률", "%", 80, 92))),
}
RANK = {"online": 0, "unknown": 1, "warning": 2, "critical": 3}
SERVICE = ("client", "ingress")
MAX_AGE = 60


def evaluate_metric(spec, value):
    _, label, unit, warn, critical, low = spec
    if (type(value) not in (int, float) or abs(value) > 10**15 or not isfinite(value)
            or (unit == "" and value not in (0, 1)) or (unit == "%" and not 0 <= value <= 100)
            or (unit not in ("", "%", "℃") and value < 0)):
        return {"label": label, "unit": unit, "value": None, "status": "unknown"}

    def crosses(limit):
        return limit is not None and (value <= limit if low else value >= limit)

    status = "critical" if crosses(critical) else "warning" if crosses(warn) else "online"
    return {"label": label, "unit": unit, "value": value, "status": status}


def upstream_paths(start):
    paths = {}
    queue = deque([(start,)])
    while queue:
        path = queue.popleft()
        for dependency in NODES[path[-1]][2]:
            if dependency != start and dependency not in paths:
                paths[dependency] = path + (dependency,)
                queue.append(paths[dependency])
    return paths


def evaluate_snapshot(payload, now=None):
    if not isinstance(payload, dict) or not isinstance(payload.get("values"), dict):
        raise ValueError("Sensor feed requires an object of values")
    sampled_at = payload.get("sampledAt")
    if not isinstance(sampled_at, str):
        raise ValueError("Sensor feed requires sampledAt")
    collected = datetime.fromisoformat(sampled_at)
    if collected.tzinfo is None:
        raise ValueError("sampledAt requires a timezone")
    age = ((now or datetime.now(timezone.utc)) - collected).total_seconds()
    if age < -10:
        raise ValueError("Sensor feed timestamp is in the future")
    if age > MAX_AGE:
        return {"status": "stale", "sampledAt": sampled_at}

    values = payload["values"]
    nodes = {}
    for key, (label, group, needs, specs) in NODES.items():
        metrics = [evaluate_metric(spec, values.get(f"{key}.{spec[0]}")) for spec in specs]
        abnormal = [item["status"] for item in metrics if RANK[item["status"]] >= 2]
        nodes[key] = {
            "label": label, "group": group, "needs": needs, "metrics": metrics,
            "status": max(abnormal, key=RANK.get) if abnormal else metrics[0]["status"],
        }

    bad = [key for key in nodes if RANK[nodes[key]["status"]] >= 2]
    upstream = {key: upstream_paths(key) for key in bad}
    roots = [key for key in bad if not any(other in upstream[key] for other in bad)]
    roots.sort(key=lambda key: (-any(key == item or key in upstream[item] for item in bad if item in SERVICE),
                                -RANK[nodes[key]["status"]]))
    candidates = []
    for key in roots:
        paths = [upstream[consumer][key][::-1] for consumer in bad if key in upstream[consumer]]
        candidates.append({
            "node": key, "paths": paths,
            "unobserved": [item for item in upstream[key] if nodes[item]["status"] == "unknown"],
        })
    return {
        "status": "online", "sampledAt": sampled_at, "nodes": nodes, "candidates": candidates,
        "serviceStatus": max((nodes[key]["status"] for key in SERVICE), key=RANK.get),
    }

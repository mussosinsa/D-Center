const byId = (id) => document.getElementById(id);
const nodes = [...document.querySelectorAll("[data-service]")];
const names = Object.fromEntries(nodes.map((node) => [node.dataset.service, node.querySelector("strong").textContent]));
const labels = {
  online: ["online", "정상"],
  warning: ["warning", "클러스터 경고"],
  critical: ["error", "클러스터 오류"],
  not_monitored: ["idle", "상태 확인 미설정"],
  auth_required: ["idle", "API 인증 필요"],
  endpoint_missing: ["idle", "상태 경로 확인 필요"],
  redirect: ["idle", "API 주소 확인 필요"],
  unavailable: ["error", "서비스 응답 오류"],
  unreachable: ["error", "연결 실패"],
  invalid_response: ["idle", "예상과 다른 응답"],
};
const waiting = ["idle", "확인 중"];
const pollInterval = 15000;
const timestamp = new Intl.DateTimeFormat("ko", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const states = {};
const sensorStates = {};
let configs = {};
let selected = "ceph";
let selectedSensor = "client";
let timer;

function stateLabel(state) {
  if (!state) return waiting;
  if (state.status === "online") {
    if (state.clusterHealth === "HEALTH_WARN") return labels.warning;
    if (state.clusterHealth === "HEALTH_ERR") return labels.critical;
  }
  return Object.hasOwn(labels, state.status) ? labels[state.status] : ["idle", "상태 조회 실패"];
}

async function getJson(path) {
  const response = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error("Dashboard API request failed");
  return response.json();
}

function bytes(value) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"];
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${new Intl.NumberFormat("ko", { maximumFractionDigits: 1 }).format(value)} ${units[unit]}`;
}

function renderDetail() {
  const state = states[selected];
  const [, status] = stateLabel(state);
  const rows = [["API 상태", status]];
  if (selected === "ceph") {
    const capacity = state?.capacity;
    const osds = state?.osds;
    rows.push(
      ["클러스터 상태", state?.clusterHealth ?? "—"],
      ["원시 스토리지 사용량", capacity ? `${bytes(capacity.used)} / ${bytes(capacity.total)}` : "—"],
      ["가동 OSD", osds ? `${osds.up} / ${osds.total}` : "—"],
    );
  }
  if (selected === "metadata") rows.push(["서버 버전", state?.version ?? "—"]);

  byId("detail-title").textContent = names[selected];
  const metrics = byId("metrics");
  metrics.replaceChildren();
  for (const [label, value] of rows) {
    const row = metrics.insertRow();
    const title = document.createElement("th");
    title.scope = "row";
    title.textContent = label;
    row.append(title);
    row.insertCell().textContent = value;
  }

  const url = configs[selected]?.url;
  const canLaunch = typeof url === "string" && /^https?:\/\//i.test(url);
  const launch = byId("launch");
  launch.hidden = !canLaunch;
  if (canLaunch) launch.href = url;
  else launch.removeAttribute("href");
  byId("detail-note").textContent = canLaunch ? "" : "원본 UI 주소가 설정되지 않았습니다.";
}

function addEvent(name, label, now) {
  const [tone, status] = label;
  const item = document.createElement("li");
  item.dataset.tone = tone;
  const time = document.createElement("time");
  time.dateTime = now.toISOString();
  time.textContent = timestamp.format(now);
  item.append(time, `${name} · ${status}`);
  const events = byId("events");
  events.prepend(item);
  if (events.children.length > 40) events.lastElementChild.remove();
  byId("empty-events").hidden = true;
}

function renderStatus(snapshot, now) {
  let online = 0;
  let issues = 0;
  let unknown = 0;
  for (const node of nodes) {
    const key = node.dataset.service;
    const previous = states[key];
    const next = snapshot[key] ?? { status: "unknown" };
    const label = stateLabel(next);
    const [tone, status] = label;
    if ((previous && stateLabel(previous)[1] !== status) || (!previous && (tone === "warning" || tone === "error"))) {
      addEvent(names[key], label, now);
    }
    states[key] = next;
    node.dataset.tone = tone;
    node.querySelector(".status").textContent = status;
    document.querySelector(`[data-edge="${key}"]`).dataset.tone = tone;
    if (tone === "online") online++;
    else if (tone === "idle") unknown++;
    else issues++;
  }
  byId("online-count").textContent = online;
  byId("issue-count").textContent = issues;
  byId("unknown-count").textContent = unknown;
  const tone = issues ? (nodes.some((node) => node.dataset.tone === "error") ? "error" : "warning") : unknown ? "idle" : "online";
  byId("verdict").dataset.tone = tone;
  byId("summary").textContent = issues ? "확인이 필요한 서비스가 있습니다" : unknown ? "일부 서비스의 상태를 확인할 수 없습니다" : "모든 서비스가 정상입니다";
  byId("summary-detail").textContent = issues || unknown ? "구성도에서 서비스를 선택해 확인 결과를 보세요." : "세 서비스의 상태 API가 정상 응답했습니다.";
  byId("gateway-state").textContent = "상태 API 응답 확인";
}

const sensingLabels = {
  online: ["online", "정상"],
  unknown: ["idle", "확인 불가"],
  warning: ["warning", "경고"],
  critical: ["error", "장애"],
};

function renderSensors(snapshot, now) {
  const summary = byId("sensor-summary");
  const live = byId("sensor-live");
  const time = byId("sensor-time");
  live.hidden = snapshot?.status !== "online";
  const observed = snapshot?.sampledAt && new Date(snapshot.sampledAt);
  time.textContent = observed && !Number.isNaN(observed.getTime()) ? `센싱 시각 ${timestamp.format(observed)}` : "";
  if (live.hidden) {
    summary.textContent = !snapshot ? "센싱 데이터 소스 미설정" :
      snapshot.status === "stale" ? "센싱 데이터가 오래되어 상태를 판정할 수 없습니다." :
      `센싱 데이터 조회 실패 · ${stateLabel(snapshot)[1]}`;
    return;
  }

  const { nodes: readings, candidates, serviceStatus } = snapshot;
  const [tone, serviceLabel] = sensingLabels[serviceStatus];
  summary.dataset.tone = tone;
  summary.textContent = `외부 서비스 상태: ${serviceLabel} · ${candidates.length ? `장애 후보 ${candidates.length}곳` : "관측된 장애 후보 없음"}`;

  const list = byId("sensor-candidates");
  list.replaceChildren();
  for (const candidate of candidates) {
    const item = document.createElement("li");
    const cause = document.createElement("button");
    cause.type = "button";
    cause.textContent = readings[candidate.node].label;
    cause.addEventListener("click", () => selectSensor(candidate.node));
    item.append(cause);
    for (const path of candidate.paths) {
      const route = document.createElement("p");
      route.textContent = `영향이 관측된 지점까지의 의존 경로: ${path.map((key) => readings[key].label).join(" → ")}`;
      item.append(route);
    }
    if (candidate.unobserved.length) {
      const dependency = document.createElement("p");
      dependency.textContent = `미관측 의존 지점: ${candidate.unobserved.map((key) => readings[key].label).join(", ")}`;
      item.append(dependency);
    }
    list.append(item);
  }

  const groups = new Map();
  const buttons = new Map();

  function selectSensor(key) {
    selectedSensor = key;
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(id === key));
    const node = readings[key];
    const detail = byId("sensor-detail");
    const title = document.createElement("h3");
    title.textContent = node.label;
    const metrics = document.createElement("ul");
    for (const metric of node.metrics) {
      const row = document.createElement("li");
      const [tone, label] = sensingLabels[metric.status];
      row.dataset.tone = tone;
      row.textContent = `${metric.label} · ${metric.value === null ? "—" : [metric.value, metric.unit].filter((value) => value !== "").join(" ")} · ${label}`;
      metrics.append(row);
    }
    detail.replaceChildren(title, metrics);
    if (node.needs.length) {
      const needs = document.createElement("p");
      needs.textContent = `의존 지점: ${node.needs.map((id) => readings[id].label).join(", ")}`;
      detail.append(needs);
    }
  }

  for (const [key, node] of Object.entries(readings)) {
    if (!groups.has(node.group)) {
      const group = document.createElement("section");
      const title = document.createElement("h3");
      title.textContent = node.group;
      group.append(title);
      groups.set(node.group, group);
    }
    const button = document.createElement("button");
    button.type = "button";
    const [tone, label] = sensingLabels[node.status];
    const before = sensorStates[key];
    if ((before && before !== node.status) || (!before && (tone === "warning" || tone === "error"))) {
      addEvent(node.label, [tone, label], now);
    }
    sensorStates[key] = node.status;
    button.dataset.tone = tone;
    button.textContent = `${node.label} · ${label}`;
    button.addEventListener("click", () => selectSensor(key));
    buttons.set(key, button);
    groups.get(node.group).append(button);
  }
  const grid = byId("sensor-nodes");
  const focused = [...grid.querySelectorAll("button")].indexOf(document.activeElement);
  grid.replaceChildren(...groups.values());
  selectSensor(readings[selectedSensor] ? selectedSensor : Object.keys(readings)[0]);
  if (focused >= 0) grid.querySelectorAll("button")[focused]?.focus();
}

async function update() {
  clearTimeout(timer);
  byId("refresh").disabled = true;
  try {
    const [config, status] = await Promise.allSettled([getJson("./api/config"), getJson("./api/status")]);
    if (config.status === "fulfilled") configs = config.value;
    const now = new Date();
    if (status.status === "fulfilled") {
      renderStatus(status.value, now);
      renderSensors(status.value.infrastructure, now);
      byId("updated").textContent = `최근 확인 ${timestamp.format(now)} · 15초마다 갱신`;
    } else {
      renderStatus({}, now);
      renderSensors({ status: "unreachable" }, now);
      byId("gateway-state").textContent = "상태 API 응답 없음";
      byId("summary").textContent = "대시보드 상태 조회 실패";
      byId("summary-detail").textContent = "자동 갱신 시 다시 확인합니다.";
      byId("updated").textContent = "최근 조회 실패 · 15초 후 재시도";
    }
    if (config.status === "rejected") byId("summary-detail").textContent += " 서비스 연결 설정을 읽지 못했습니다.";
    renderDetail();
  } finally {
    byId("refresh").disabled = false;
    timer = setTimeout(update, pollInterval);
  }
}

async function renderAnalysis() {
  document.title = "D-Center | 분석";
  byId("page-title").textContent = "분석";
  const nav = byId("analysis-nav");
  nav.href = "./";
  nav.textContent = "관제";
  byId("updated").hidden = true;
  byId("refresh").hidden = true;
  for (const section of document.querySelectorAll("[data-monitor]")) section.hidden = true;
  byId("analysis").hidden = false;
  let analysis;
  try {
    analysis = (await getJson("./api/config")).analysis ?? {};
  } catch {
    for (const status of document.querySelectorAll("#analysis [role=status]")) {
      status.textContent = "연결 설정을 읽지 못했습니다.";
    }
    return;
  }
  for (const tool of document.querySelectorAll("[data-analysis]")) {
    const url = analysis[tool.dataset.analysis];
    const available = typeof url === "string" && /^https?:\/\//i.test(url);
    const link = tool.querySelector("a");
    const status = tool.querySelector("[role=status]");
    link.hidden = !available;
    status.hidden = available;
    if (available) link.href = url;
    else status.textContent = "서비스 주소가 설정되지 않았습니다.";
  }
}

if (new URLSearchParams(window.location.search).get("view") === "analysis") {
  renderAnalysis();
} else {
  for (const node of nodes) {
    node.addEventListener("click", () => {
      selected = node.dataset.service;
      for (const item of nodes) item.setAttribute("aria-pressed", String(item === node));
      renderDetail();
    });
  }
  byId("refresh").addEventListener("click", update);
  renderDetail();
  update();
}

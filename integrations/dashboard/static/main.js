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
let configs = {};
let selected = "ceph";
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

function addEvent(key, label, now) {
  const [tone, status] = label;
  const item = document.createElement("li");
  item.dataset.tone = tone;
  const time = document.createElement("time");
  time.dateTime = now.toISOString();
  time.textContent = timestamp.format(now);
  item.append(time, `${names[key]} · ${status}`);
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
      addEvent(key, label, now);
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

async function update() {
  clearTimeout(timer);
  byId("refresh").disabled = true;
  try {
    const [config, status] = await Promise.allSettled([getJson("./api/config"), getJson("./api/status")]);
    if (config.status === "fulfilled") configs = config.value;
    const now = new Date();
    if (status.status === "fulfilled") {
      renderStatus(status.value, now);
      byId("updated").textContent = `최근 확인 ${timestamp.format(now)} · 15초마다 갱신`;
    } else {
      renderStatus({}, now);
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

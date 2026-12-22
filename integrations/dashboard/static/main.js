const cards = [...document.querySelectorAll("[data-service]")];
const refresh = document.querySelector("#refresh");
const updated = document.querySelector("#updated");
const error = document.querySelector("#error");

const statuses = {
  online: "연결됨",
  not_monitored: "상태 확인 미설정",
  auth_required: "API 인증 필요",
  endpoint_missing: "상태 경로 확인 필요",
  redirect: "API 주소 확인 필요",
  unavailable: "서비스 응답 오류",
  unreachable: "연결 실패",
  invalid_response: "예상과 다른 응답",
};

async function getJson(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(path);
  return response.json();
}

function configureCard(card, config) {
  const launch = card.querySelector(".launch");
  const url = typeof config?.url === "string" && /^https?:\/\//i.test(config.url) ? config.url : null;
  launch.hidden = !url;
  card.querySelector(".missing").hidden = Boolean(url);
  if (url) launch.href = url;
  else launch.removeAttribute("href");
}

function byteSize(value) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"];
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${new Intl.NumberFormat("ko", { maximumFractionDigits: 1 }).format(value)} ${units[unit]}`;
}

function showStatus(card, state) {
  const badge = card.querySelector(".status");
  const health = state.clusterHealth;
  badge.textContent = statuses[state.status] ?? "상태 확인 실패";
  badge.dataset.tone = state.status === "online" ? "online" : state.status === "not_monitored" ? "idle" : "error";
  if (health === "HEALTH_WARN" || health === "HEALTH_ERR") {
    badge.textContent = health === "HEALTH_WARN" ? "클러스터 경고" : "클러스터 오류";
    badge.dataset.tone = health === "HEALTH_WARN" ? "warning" : "error";
  }

  const values = {
    health,
    capacity: state.capacity && `${byteSize(state.capacity.used)} / ${byteSize(state.capacity.total)}`,
    osds: state.osds && `${state.osds.up} / ${state.osds.total}`,
    version: state.version,
  };
  const metrics = card.querySelector(".metrics");
  if (!metrics) return;
  for (const row of metrics.children) {
    const value = values[row.dataset.metric];
    row.hidden = !value;
    row.querySelector("dd").textContent = value ?? "";
  }
  metrics.hidden = [...metrics.children].every((row) => row.hidden);
}

async function update() {
  refresh.disabled = true;
  error.hidden = true;
  const [config, status] = await Promise.allSettled([getJson("./api/config"), getJson("./api/status")]);
  for (const card of cards) {
    const key = card.dataset.service;
    if (config.status === "fulfilled") configureCard(card, config.value[key]);
    showStatus(card, status.status === "fulfilled" ? status.value[key] ?? {} : {});
  }
  if (config.status === "rejected" || status.status === "rejected") {
    error.textContent = "대시보드 서버에서 연결 정보를 모두 가져오지 못했습니다.";
    error.hidden = false;
  }
  updated.textContent = status.status === "fulfilled" ? `최근 확인 ${new Date().toLocaleTimeString("ko")}` : "";
  refresh.disabled = false;
}

refresh.addEventListener("click", update);
update();

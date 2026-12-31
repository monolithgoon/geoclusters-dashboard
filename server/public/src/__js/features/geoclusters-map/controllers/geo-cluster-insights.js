import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

const REGION_METRICS = {
  allocation: {
    unit: " ha",
    values: {
      "zone-a": 1240, "zone-a1": 720, "zone-a2": 520,
      "zone-b": 850,  "zone-b1": 490, "zone-b2": 360,
      "zone-c": 1390, "zone-c1": 540, "zone-c2": 850
    }
  },
  harvest: {
    unit: "%",
    values: {
      "zone-a": 68, "zone-a1": 74, "zone-a2": 59,
      "zone-b": 81, "zone-b1": 86, "zone-b2": 72,
      "zone-c": 44, "zone-c1": 38, "zone-c2": 51
    }
  },
  risk: {
    unit: " idx",
    values: {
      "zone-a": 0.28, "zone-a1": 0.22, "zone-a2": 0.39,
      "zone-b": 0.19, "zone-b1": 0.16, "zone-b2": 0.25,
      "zone-c": 0.54, "zone-c1": 0.61, "zone-c2": 0.46
    }
  }
};

const PHENOLOGY_BY_SLIDE = [
  { prep: "12%", veg: "28%", flowering: "31%", harvest: "21%", post: "8%" },
  { prep: "6%",  veg: "19%", flowering: "25%", harvest: "36%", post: "14%" },
  { prep: "24%", veg: "34%", flowering: "22%", harvest: "15%", post: "5%" }
];

export function renderDelinquencyBar(containerEl, buckets, covenantPct = 5, onSelectBucket) {
  if (!containerEl) return;
  const host = d3.select(containerEl);
  host.selectAll("*").remove();

  const total = d3.sum(buckets || [], (d) => d.value);
  if (!buckets?.length || !total) {
    host.append("div")
      .attr("class", "source-alert")
      .text("Data source needed — connect loan ledger to render delinquency bar");
    return;
  }

  const width = containerEl.clientWidth || 280;
  const height = 42;
  const svg = host.append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", "100%")
    .attr("height", height);

  const defs = svg.append("defs");
  const patterns = [
    { id: "p-current", bg: "#f1f5f9", stroke: "#94a3b8", angle: 0 },
    { id: "p-30",      bg: "#cbd5e1", stroke: "#475569", angle: 45 },
    { id: "p-90",      bg: "#64748b", stroke: "#0f172a", angle: -45 },
    { id: "p-default", bg: "#1e293b", stroke: "#ffffff", angle: 90 }
  ];

  patterns.forEach((p) => {
    const pat = defs.append("pattern")
      .attr("id", p.id)
      .attr("width", 6)
      .attr("height", 6)
      .attr("patternUnits", "userSpaceOnUse")
      .attr("patternTransform", `rotate(${p.angle})`);
    pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", p.bg);
    pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6)
      .attr("stroke", p.stroke).attr("stroke-width", 1.5);
  });

  const x = d3.scaleLinear().domain([0, total]).range([0, width]);
  let offset = 0;

  const segments = buckets.map((d) => {
    const start = offset;
    offset += d.value;
    return { ...d, start, end: offset, pct: (d.value / total) * 100 };
  });

  svg.selectAll("rect.seg")
    .data(segments)
    .join("rect")
    .attr("class", "seg")
    .attr("x", (d) => x(d.start))
    .attr("y", 10)
    .attr("width", (d) => Math.max(0, x(d.end) - x(d.start)))
    .attr("height", 18)
    .attr("fill", (d) => `url(#${d.patternId})`)
    .attr("stroke", "#0f172a")
    .attr("stroke-width", 0.75)
    .style("cursor", "pointer")
    .on("click", (_, d) => onSelectBucket?.(d))
    .append("title")
    .text((d) => `${d.label}: ${d.pct.toFixed(1)}%`);

  const covenantX = x((covenantPct / 100) * total);
  svg.append("line")
    .attr("x1", covenantX).attr("x2", covenantX)
    .attr("y1", 4).attr("y2", 34)
    .attr("stroke", "#0f172a")
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "2 2");

  svg.append("text")
    .attr("x", Math.min(covenantX + 3, width - 46))
    .attr("y", 8)
    .attr("font-size", "8px")
    .attr("fill", "#334155")
    .text(`Cap ${covenantPct}%`);
}

export function updateRegionChoropleth(carouselEl, metricKey, onSelectZone) {
  if (!carouselEl) return;
  const spec = REGION_METRICS[metricKey] || REGION_METRICS.allocation;
  const ramp = ["#f1f5f9", "#cbd5e1", "#94a3b8", "#475569", "#0f172a"];
  const values = Object.values(spec.values);
  const extent = d3.extent(values);
  const colorScale = d3.scaleQuantize().domain(extent).range(ramp);

  d3.select(carouselEl)
    .selectAll("[data-zone-id]")
    .attr("fill", function () {
      const id = this.getAttribute("data-zone-id");
      const val = spec.values[id];
      return val == null ? "#ffffff" : colorScale(val);
    })
    .style("cursor", "pointer")
    .on("click", function () {
      const id = this.getAttribute("data-zone-id");
      onSelectZone?.({ metric: metricKey, zoneId: id, value: spec.values[id], unit: spec.unit });
    });

  const readoutEl = carouselEl.querySelector(".choropleth-scale-readout");
  if (readoutEl) {
    readoutEl.textContent = `${extent[0]}${spec.unit}–${extent[1]}${spec.unit}`;
  }
}

function syncPhenologyStrip(carouselEl, slideIndex = 0) {
  const stageData = PHENOLOGY_BY_SLIDE[slideIndex] || PHENOLOGY_BY_SLIDE[0];
  carouselEl.querySelectorAll(".pheno-step").forEach((el) => {
    const stage = el.dataset.stage;
    const valEl = el.querySelector(".stage-val");
    if (valEl && stageData[stage]) valEl.textContent = stageData[stage];
  });
}

function initInsightsPane() {
  const pane = document.getElementById("geo_cluster_insights_tab_pane");
  const carouselEl = document.getElementById("carouselExampleIndicators");
  const statusEl = document.getElementById("insights_filter_status");
  if (!pane || !carouselEl) return;

  let activeMetric = "allocation";

  const setStatus = (text) => {
    if (statusEl) statusEl.textContent = `ⓘ ${text}`;
  };

  // Mode buttons: Allocation | Harvest % | Risk
  carouselEl.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      carouselEl.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeMetric = btn.dataset.metric || "allocation";
      updateRegionChoropleth(carouselEl, activeMetric, (zone) => {
        setStatus(`Filtered by ${zone.zoneId} (${zone.metric}: ${zone.value}${zone.unit})`);
      });
    });
  });

  // Phenology step clicks
  carouselEl.querySelectorAll(".pheno-step").forEach((step) => {
    step.addEventListener("click", () => {
      carouselEl.querySelectorAll(".pheno-step").forEach((s) => s.classList.remove("is-active"));
      step.classList.add("is-active");
      setStatus(`Filtered by phenology stage: ${step.dataset.stage}`);
    });
  });

  // Re-apply choropleth & phenology on Bootstrap slide change
  carouselEl.addEventListener("slid.bs.carousel", (event) => {
    const idx = typeof event.to === "number" ? event.to : 0;
    syncPhenologyStrip(carouselEl, idx);
    updateRegionChoropleth(carouselEl, activeMetric, (zone) => {
      setStatus(`Filtered by ${zone.zoneId} (${zone.metric}: ${zone.value}${zone.unit})`);
    });
  });

  // Initial render (empty state until loan ledger is wired; pass sample buckets to preview)
  const riskChartEl = pane.querySelector(".d3-delinquency-chart");
  renderDelinquencyBar(riskChartEl, [], 5, (bucket) => {
    setStatus(`Filtered by delinquency bucket: ${bucket.label}`);
  });

  syncPhenologyStrip(carouselEl, 0);
  updateRegionChoropleth(carouselEl, activeMetric, (zone) => {
    setStatus(`Filtered by ${zone.zoneId} (${zone.metric}: ${zone.value}${zone.unit})`);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initInsightsPane);
} else {
  initInsightsPane();
}
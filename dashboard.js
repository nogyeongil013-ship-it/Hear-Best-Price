(() => {
  const data = window.DASHBOARD_DATA;
  if (!data) {
    document.body.innerHTML = "<p style='padding:2rem;font-family:sans-serif'>데이터를 불러오지 못했습니다. data.js를 확인하세요.</p>";
    return;
  }

  const sales = data["매출현황"].rows;
  const products = data["제품목록"].rows;
  const customers = data["고객현황"].rows;
  const monthly = data["월별실적"].rows;

  const won = (n) =>
    new Intl.NumberFormat("ko-KR", {
      style: "currency",
      currency: "KRW",
      maximumFractionDigits: 0,
    }).format(n || 0);

  const compactWon = (n) => {
    const v = Number(n) || 0;
    if (Math.abs(v) >= 1e8) return `${(v / 1e8).toFixed(1)}억`;
    if (Math.abs(v) >= 1e4) return `${Math.round(v / 1e4)}만`;
    return new Intl.NumberFormat("ko-KR").format(v);
  };

  const num = (n, digits = 0) =>
    new Intl.NumberFormat("ko-KR", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n || 0);

  const sumBy = (rows, key) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);

  const groupSum = (rows, groupKey, valueKey) => {
    const map = new Map();
    for (const row of rows) {
      const k = row[groupKey];
      map.set(k, (map.get(k) || 0) + (Number(row[valueKey]) || 0));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  };

  const palette = [
    "#0f766e",
    "#2563eb",
    "#c2410c",
    "#7c3aed",
    "#0ea5e9",
    "#ca8a04",
    "#db2777",
    "#334155",
  ];

  Chart.defaults.font.family = "'Noto Sans KR', 'Sora', sans-serif";
  Chart.defaults.color = "#6b7c89";
  Chart.defaults.borderColor = "rgba(215, 224, 230, 0.9)";

  const charts = {};

  function makeChart(id, config) {
    if (charts[id]) charts[id].destroy();
    const el = document.getElementById(id);
    if (!el) return;
    charts[id] = new Chart(el, config);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderOverview() {
    const totalSales = sumBy(sales, "매출액");
    const totalProfit = sumBy(sales, "순이익");
    const totalOrders = sumBy(sales, "주문수");
    const activeCustomers = customers.filter((c) => c["활성"] === "Y").length;
    const avgAchieve =
      monthly.reduce((a, r) => a + Number(r["달성률(%)"] || 0), 0) / (monthly.length || 1);

    setText("kpi-sales", won(totalSales));
    setText("kpi-profit", won(totalProfit));
    setText("kpi-orders", num(totalOrders));
    setText("kpi-customers", `${activeCustomers} / ${customers.length}`);
    setText("kpi-sales-sub", `순이익률 ${((totalProfit / totalSales) * 100).toFixed(1)}%`);
    setText("kpi-profit-sub", `건당 이익 ${won(totalProfit / (totalOrders || 1))}`);
    setText("kpi-orders-sub", `일평균 ${num(totalOrders / (sales.length || 1))}건`);
    setText("kpi-customers-sub", `활성 고객 ${((activeCustomers / customers.length) * 100).toFixed(0)}%`);
    setText("meta-rows", `${sales.length + products.length + customers.length + monthly.length}행`);
    setText("meta-achieve", `${avgAchieve.toFixed(1)}%`);

    const byDate = [...sales].sort((a, b) => String(a["날짜"]).localeCompare(String(b["날짜"])));
    makeChart("chart-overview-trend", {
      type: "line",
      data: {
        labels: byDate.map((r) => String(r["날짜"]).slice(5)),
        datasets: [
          {
            label: "매출액",
            data: byDate.map((r) => r["매출액"]),
            borderColor: "#0f766e",
            backgroundColor: "rgba(15, 118, 110, 0.12)",
            fill: true,
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2.5,
          },
          {
            label: "순이익",
            data: byDate.map((r) => r["순이익"]),
            borderColor: "#2563eb",
            backgroundColor: "transparent",
            tension: 0.35,
            pointRadius: 0,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", align: "end" },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${won(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          y: {
            ticks: { callback: (v) => compactWon(v) },
            grid: { color: "rgba(215,224,230,0.7)" },
          },
          x: { grid: { display: false } },
        },
      },
    });

    const channel = groupSum(sales, "채널", "매출액");
    makeChart("chart-overview-channel", {
      type: "doughnut",
      data: {
        labels: channel.map(([k]) => k),
        datasets: [
          {
            data: channel.map(([, v]) => v),
            backgroundColor: palette,
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: { position: "bottom" },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.label}: ${won(ctx.parsed)}`,
            },
          },
        },
      },
    });

    makeChart("chart-overview-monthly", {
      type: "bar",
      data: {
        labels: monthly.map((r) => r["연월"]),
        datasets: [
          {
            type: "bar",
            label: "실제매출",
            data: monthly.map((r) => r["실제매출"]),
            backgroundColor: "rgba(15, 118, 110, 0.75)",
            borderRadius: 8,
            order: 2,
          },
          {
            type: "line",
            label: "목표매출",
            data: monthly.map((r) => r["목표매출"]),
            borderColor: "#c2410c",
            backgroundColor: "transparent",
            tension: 0.3,
            pointRadius: 3,
            borderWidth: 2,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", align: "end" },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${won(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          y: {
            ticks: { callback: (v) => compactWon(v) },
            grid: { color: "rgba(215,224,230,0.7)" },
          },
          x: { grid: { display: false } },
        },
      },
    });
  }

  function unique(rows, key) {
    return [...new Set(rows.map((r) => r[key]))].sort((a, b) => String(a).localeCompare(String(b), "ko"));
  }

  function fillSelect(id, values, allLabel = "전체") {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML =
      `<option value="">${allLabel}</option>` +
      values.map((v) => `<option value="${v}">${v}</option>`).join("");
    if ([...el.options].some((o) => o.value === prev)) el.value = prev;
  }

  function filteredSales() {
    const channel = document.getElementById("filter-channel")?.value || "";
    const region = document.getElementById("filter-region")?.value || "";
    const category = document.getElementById("filter-category")?.value || "";
    return sales.filter(
      (r) =>
        (!channel || r["채널"] === channel) &&
        (!region || r["지역"] === region) &&
        (!category || r["제품군"] === category)
    );
  }

  function renderSales() {
    fillSelect("filter-channel", unique(sales, "채널"));
    fillSelect("filter-region", unique(sales, "지역"));
    fillSelect("filter-category", unique(sales, "제품군"));

    const rows = filteredSales();
    const totalSales = sumBy(rows, "매출액");
    const totalProfit = sumBy(rows, "순이익");
    const totalDiscount = sumBy(rows, "할인액");
    const totalOrders = sumBy(rows, "주문수");

    setText("sales-kpi-1", won(totalSales));
    setText("sales-kpi-2", won(totalProfit));
    setText("sales-kpi-3", won(totalDiscount));
    setText("sales-kpi-4", num(totalOrders));

    const byRegion = groupSum(rows, "지역", "매출액");
    makeChart("chart-sales-region", {
      type: "bar",
      data: {
        labels: byRegion.map(([k]) => k),
        datasets: [
          {
            label: "매출액",
            data: byRegion.map(([, v]) => v),
            backgroundColor: byRegion.map((_, i) => palette[i % palette.length]),
            borderRadius: 8,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => won(ctx.parsed.x) } },
        },
        scales: {
          x: { ticks: { callback: (v) => compactWon(v) }, grid: { color: "rgba(215,224,230,0.7)" } },
          y: { grid: { display: false } },
        },
      },
    });

    const byCat = groupSum(rows, "제품군", "매출액");
    makeChart("chart-sales-category", {
      type: "polarArea",
      data: {
        labels: byCat.map(([k]) => k),
        datasets: [
          {
            data: byCat.map(([, v]) => v),
            backgroundColor: byCat.map((_, i) => palette[i % palette.length] + "cc"),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom" },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${won(ctx.raw)}` } },
        },
        scales: { r: { ticks: { display: false }, grid: { color: "rgba(215,224,230,0.7)" } } },
      },
    });

    const tbody = document.querySelector("#sales-table tbody");
    tbody.innerHTML = rows
      .slice()
      .sort((a, b) => String(b["날짜"]).localeCompare(String(a["날짜"])))
      .map(
        (r) => `<tr>
          <td>${r["날짜"]}</td>
          <td>${r["채널"]}</td>
          <td>${r["지역"]}</td>
          <td>${r["제품군"]}</td>
          <td class="num">${num(r["주문수"])}</td>
          <td class="num">${won(r["매출액"])}</td>
          <td class="num">${won(r["할인액"])}</td>
          <td class="num">${won(r["순이익"])}</td>
        </tr>`
      )
      .join("");
  }

  function renderProducts() {
    const q = (document.getElementById("product-search")?.value || "").trim().toLowerCase();
    const rows = products.filter((p) => {
      if (!q) return true;
      return [p["SKU"], p["제품명"], p["브랜드"], p["카테고리"]].some((v) =>
        String(v).toLowerCase().includes(q)
      );
    });

    const maxStock = Math.max(...products.map((p) => Number(p["재고"]) || 0), 1);
    const totalUnits = sumBy(rows, "판매량");
    const avgRating =
      rows.reduce((a, r) => a + Number(r["평점"] || 0), 0) / (rows.length || 1);
    const lowStock = rows.filter((r) => Number(r["재고"]) < 50).length;

    setText("product-kpi-1", num(rows.length));
    setText("product-kpi-2", num(totalUnits));
    setText("product-kpi-3", avgRating.toFixed(2));
    setText("product-kpi-4", String(lowStock));

    const ranked = [...rows].sort((a, b) => Number(b["판매량"]) - Number(a["판매량"]));
    makeChart("chart-product-sales", {
      type: "bar",
      data: {
        labels: ranked.map((r) => r["제품명"]),
        datasets: [
          {
            label: "판매량",
            data: ranked.map((r) => r["판매량"]),
            backgroundColor: "rgba(37, 99, 235, 0.75)",
            borderRadius: 8,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: "rgba(215,224,230,0.7)" } },
          y: { grid: { display: false } },
        },
      },
    });

    const byBrand = groupSum(rows, "브랜드", "판매량");
    makeChart("chart-product-brand", {
      type: "doughnut",
      data: {
        labels: byBrand.map(([k]) => k),
        datasets: [{ data: byBrand.map(([, v]) => v), backgroundColor: palette, borderWidth: 0 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "58%",
        plugins: { legend: { position: "bottom" } },
      },
    });

    const tbody = document.querySelector("#product-table tbody");
    tbody.innerHTML = ranked
      .map((r) => {
        const stock = Number(r["재고"]) || 0;
        const pct = Math.round((stock / maxStock) * 100);
        const low = stock < 50;
        return `<tr>
          <td>${r["SKU"]}</td>
          <td>${r["제품명"]}</td>
          <td>${r["브랜드"]}</td>
          <td>${r["카테고리"]}</td>
          <td class="num">${won(r["정가"])}</td>
          <td class="num">${won(r["할인가"])}</td>
          <td>
            <div class="stock-bar">
              <span${low ? ' class="badge low"' : ""}>${num(stock)}</span>
              <div class="stock-track"><div class="stock-fill" style="width:${pct}%"></div></div>
            </div>
          </td>
          <td class="center">${Number(r["평점"]).toFixed(1)}</td>
          <td class="num">${num(r["판매량"])}</td>
        </tr>`;
      })
      .join("");
  }

  function gradeClass(g) {
    if (g === "VIP") return "vip";
    if (g === "골드") return "gold";
    if (g === "실버") return "silver";
    return "normal";
  }

  function renderCustomers() {
    const q = (document.getElementById("customer-search")?.value || "").trim().toLowerCase();
    const grade = document.getElementById("filter-grade")?.value || "";
    fillSelect("filter-grade", unique(customers, "등급"));

    const rows = customers.filter((c) => {
      const okGrade = !grade || c["등급"] === grade;
      if (!okGrade) return false;
      if (!q) return true;
      return [c["고객ID"], c["이름"], c["지역"], c["등급"]].some((v) =>
        String(v).toLowerCase().includes(q)
      );
    });

    const totalSpend = sumBy(rows, "누적구매");
    const avgVisit =
      rows.reduce((a, r) => a + Number(r["방문횟수"] || 0), 0) / (rows.length || 1);
    const active = rows.filter((r) => r["활성"] === "Y").length;

    setText("customer-kpi-1", num(rows.length));
    setText("customer-kpi-2", won(totalSpend));
    setText("customer-kpi-3", avgVisit.toFixed(1));
    setText("customer-kpi-4", `${active}`);

    const byGrade = groupSum(rows, "등급", "누적구매");
    makeChart("chart-customer-grade", {
      type: "bar",
      data: {
        labels: byGrade.map(([k]) => k),
        datasets: [
          {
            label: "누적구매",
            data: byGrade.map(([, v]) => v),
            backgroundColor: ["#ca8a04", "#c2410c", "#64748b", "#0f766e"],
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => won(ctx.parsed.y) } },
        },
        scales: {
          y: { ticks: { callback: (v) => compactWon(v) }, grid: { color: "rgba(215,224,230,0.7)" } },
          x: { grid: { display: false } },
        },
      },
    });

    const byRegion = groupSum(rows, "지역", "누적구매");
    makeChart("chart-customer-region", {
      type: "pie",
      data: {
        labels: byRegion.map(([k]) => k),
        datasets: [{ data: byRegion.map(([, v]) => v), backgroundColor: palette, borderWidth: 0 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom" },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${won(ctx.parsed)}` } },
        },
      },
    });

    const tbody = document.querySelector("#customer-table tbody");
    tbody.innerHTML = [...rows]
      .sort((a, b) => Number(b["누적구매"]) - Number(a["누적구매"]))
      .map(
        (r) => `<tr>
          <td>${r["고객ID"]}</td>
          <td>${r["이름"]}</td>
          <td><span class="badge ${gradeClass(r["등급"])}">${r["등급"]}</span></td>
          <td>${r["가입일"]}</td>
          <td>${r["지역"]}</td>
          <td class="num">${won(r["누적구매"])}</td>
          <td class="num">${num(r["방문횟수"])}</td>
          <td>${r["최근구매일"]}</td>
          <td class="center"><span class="badge ${r["활성"] === "Y" ? "y" : "n"}">${r["활성"]}</span></td>
        </tr>`
      )
      .join("");
  }

  function renderMonthly() {
    const totalActual = sumBy(monthly, "실제매출");
    const totalTarget = sumBy(monthly, "목표매출");
    const avgRoas =
      monthly.reduce((a, r) => a + Number(r["ROAS"] || 0), 0) / (monthly.length || 1);
    const netCustomers = sumBy(monthly, "신규고객") - sumBy(monthly, "이탈고객");

    setText("monthly-kpi-1", won(totalActual));
    setText("monthly-kpi-2", `${((totalActual / totalTarget) * 100).toFixed(1)}%`);
    setText("monthly-kpi-3", avgRoas.toFixed(2));
    setText("monthly-kpi-4", num(netCustomers));

    makeChart("chart-monthly-goal", {
      type: "line",
      data: {
        labels: monthly.map((r) => r["연월"]),
        datasets: [
          {
            label: "목표매출",
            data: monthly.map((r) => r["목표매출"]),
            borderColor: "#94a3b8",
            borderDash: [6, 4],
            tension: 0.3,
            pointRadius: 3,
            borderWidth: 2,
          },
          {
            label: "실제매출",
            data: monthly.map((r) => r["실제매출"]),
            borderColor: "#0f766e",
            backgroundColor: "rgba(15, 118, 110, 0.12)",
            fill: true,
            tension: 0.3,
            pointRadius: 3,
            borderWidth: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top", align: "end" },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${won(ctx.parsed.y)}` } },
        },
        scales: {
          y: { ticks: { callback: (v) => compactWon(v) }, grid: { color: "rgba(215,224,230,0.7)" } },
          x: { grid: { display: false } },
        },
      },
    });

    makeChart("chart-monthly-roas", {
      type: "bar",
      data: {
        labels: monthly.map((r) => r["연월"]),
        datasets: [
          {
            label: "ROAS",
            data: monthly.map((r) => r["ROAS"]),
            backgroundColor: monthly.map((r) =>
              Number(r["ROAS"]) >= 25 ? "rgba(22, 121, 76, 0.8)" : "rgba(180, 83, 9, 0.75)"
            ),
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `ROAS ${ctx.parsed.y}` } },
        },
        scales: {
          y: { grid: { color: "rgba(215,224,230,0.7)" } },
          x: { grid: { display: false } },
        },
      },
    });

    makeChart("chart-monthly-customers", {
      type: "bar",
      data: {
        labels: monthly.map((r) => r["연월"]),
        datasets: [
          {
            label: "신규고객",
            data: monthly.map((r) => r["신규고객"]),
            backgroundColor: "rgba(37, 99, 235, 0.75)",
            borderRadius: 6,
          },
          {
            label: "이탈고객",
            data: monthly.map((r) => r["이탈고객"]),
            backgroundColor: "rgba(180, 35, 24, 0.7)",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "top", align: "end" } },
        scales: {
          y: { grid: { color: "rgba(215,224,230,0.7)" } },
          x: { grid: { display: false } },
        },
      },
    });

    const tbody = document.querySelector("#monthly-table tbody");
    tbody.innerHTML = monthly
      .map((r) => {
        const rate = Number(r["달성률(%)"]);
        const tone = rate >= 100 ? "up" : "down";
        return `<tr>
          <td>${r["연월"]}</td>
          <td class="num">${won(r["목표매출"])}</td>
          <td class="num">${won(r["실제매출"])}</td>
          <td class="num ${tone === "up" ? "" : ""}" style="color:${rate >= 100 ? "var(--ok)" : "var(--danger)"};font-weight:700">${rate.toFixed(1)}%</td>
          <td class="num">${num(r["신규고객"])}</td>
          <td class="num">${num(r["이탈고객"])}</td>
          <td class="num">${won(r["광고비"])}</td>
          <td class="num">${Number(r["ROAS"]).toFixed(2)}</td>
        </tr>`;
      })
      .join("");
  }

  const renderers = {
    overview: renderOverview,
    sales: renderSales,
    products: renderProducts,
    customers: renderCustomers,
    monthly: renderMonthly,
  };

  const rendered = new Set();

  function showPanel(name) {
    document.querySelectorAll(".nav button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.panel === name);
    });
    document.querySelectorAll(".panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${name}`);
    });
    if (!rendered.has(name)) {
      renderers[name]?.();
      rendered.add(name);
    } else if (name === "sales") {
      renderSales();
    } else if (name === "products") {
      renderProducts();
    } else if (name === "customers") {
      renderCustomers();
    }
  }

  document.querySelectorAll(".nav button").forEach((btn) => {
    btn.addEventListener("click", () => showPanel(btn.dataset.panel));
  });

  ["filter-channel", "filter-region", "filter-category"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      rendered.delete("sales");
      if (document.getElementById("panel-sales")?.classList.contains("active")) renderSales();
    });
  });

  document.getElementById("product-search")?.addEventListener("input", () => {
    if (document.getElementById("panel-products")?.classList.contains("active")) renderProducts();
  });

  document.getElementById("customer-search")?.addEventListener("input", () => {
    if (document.getElementById("panel-customers")?.classList.contains("active")) renderCustomers();
  });

  document.getElementById("filter-grade")?.addEventListener("change", () => {
    if (document.getElementById("panel-customers")?.classList.contains("active")) renderCustomers();
  });

  showPanel("overview");
})();

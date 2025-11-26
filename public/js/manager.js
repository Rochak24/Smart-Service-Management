// Fetch stats
fetch("/api/stats")
  .then(res => res.json())
  .then(data => {
      document.getElementById("totalRequests").textContent = data.total;
      document.getElementById("pendingRequests").textContent = data.pending;
      document.getElementById("inProgressRequests").textContent = data.in_progress;
      document.getElementById("resolvedRequests").textContent = data.resolved;

      loadCharts(data);
  });


// Export CSV
document.getElementById("exportCSV").addEventListener("click", () => {
  window.location.href = "/api/export-csv";
});


// Load charts
function loadCharts(stats) {

  // STATUS PIE CHART
  new Chart(document.getElementById("statusChart"), {
    type: "pie",
    data: {
      labels: ["Pending", "In Progress", "Resolved"],
      datasets: [{
        data: [stats.pending, stats.in_progress, stats.resolved],
        backgroundColor: ["#f4d03f", "#5dade2", "#58d68d"]
      }]
    }
  });

  // TIMELINE CHART (Requests over time)
  fetch("/api/requests-over-time")
    .then(res => res.json())
    .then(rows => {
      new Chart(document.getElementById("timelineChart"), {
        type: "line",
        data: {
          labels: rows.map(r => r.date),
          datasets: [{
            label: "Requests",
            data: rows.map(r => r.count),
            borderColor: "#5dade2",
            fill: false,
            tension: 0.3
          }]
        }
      });
    });

  // CATEGORY CHART
  fetch("/api/category-stats")
    .then(res => res.json())
    .then(rows => {
      new Chart(document.getElementById("categoryChart"), {
        type: "bar",
        data: {
          labels: rows.map(r => r.category),
          datasets: [{
            label: "Count",
            data: rows.map(r => r.count),
            backgroundColor: "#85c1e9"
          }]
        }
      });
    });
}

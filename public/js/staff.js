const tbody = document.getElementById("staffRequestsBody");
const filter = document.getElementById("statusFilter");

function loadRequests() {
  const status = filter.value;
  let url = "/api/requests";
  if (status && status !== "All") {
    url += "?status=" + encodeURIComponent(status);
  }

  tbody.innerHTML = "<tr><td colspan='6'>Loading...</td></tr>";

  fetch(url)
    .then((res) => res.json())
    .then((data) => {
      tbody.innerHTML = "";

      if (!data.length) {
        tbody.innerHTML = "<tr><td colspan='6'>No requests.</td></tr>";
        return;
      }

      data.forEach((r) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${r.id}</td>
          <td>${r.title}</td>
          <td>${r.created_by_name}</td>
          <td>${r.priority}</td>
          <td>${r.status}</td>
          <td>
            <button data-id="${r.id}" data-status="In Progress">In Progress</button>
            <button data-id="${r.id}" data-status="Resolved">Resolved</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    })
    .catch((err) => console.error(err));
}

tbody.addEventListener("click", (e) => {
  if (e.target.tagName === "BUTTON") {
    const id = e.target.dataset.id;
    const status = e.target.dataset.status;

    fetch(`/api/requests/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
      .then((res) => res.json())
      .then(() => loadRequests())
      .catch((err) => console.error(err));
  }
});

filter.addEventListener("change", loadRequests);

loadRequests();

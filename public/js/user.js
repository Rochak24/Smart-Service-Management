fetch("/api/my-requests")
  .then((res) => res.json())
  .then((data) => {
    const tbody = document.getElementById("myRequestsBody");
    tbody.innerHTML = "";

    if (!data.length) {
      tbody.innerHTML = "<tr><td colspan='6'>No requests yet.</td></tr>";
      return;
    }

    data.forEach((r) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${r.id}</td>
        <td>${r.title}</td>
        <td>${r.category}</td>
        <td>${r.priority}</td>
        <td>${r.status}</td>
        <td>${new Date(r.created_at).toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });
  })
  .catch((err) => {
    console.error(err);
  });

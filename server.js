console.log(">>> SERVER IS USING FILE:", __filename);
console.log(">>> RUNNING FILE:", __filename);

const express = require("express");
const mysql = require("mysql2");
const session = require("express-session");
const path = require("path");

const app = express();

/* -------------------------------------------------------
   MIDDLEWARE
---------------------------------------------------------*/
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));  // Serves /css, /js, /images

app.use(
  session({
    secret: "secretkey123",
    resave: false,
    saveUninitialized: false,
  })
);

/* -------------------------------------------------------
   DATABASE : cis380
---------------------------------------------------------*/
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "cis380",
});

db.connect((err) => {
  if (err) throw err;
  console.log("MySQL Connected!");
});

/* -------------------------------------------------------
   HELPERS
---------------------------------------------------------*/
function sendView(res, file) {
  res.sendFile(path.join(__dirname, "views", file));
}

function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect("/login");
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user || req.session.user.role !== role) {
      return res.redirect("/login");
    }
    next();
  };
}

/* -------------------------------------------------------
   BASIC PAGES
---------------------------------------------------------*/
app.get("/", (req, res) => sendView(res, "index.html"));
app.get("/login", (req, res) => sendView(res, "login.html"));
app.get("/register", (req, res) => sendView(res, "register.html"));
app.get("/new_request", requireRole("end_user"), (req, res) =>
  sendView(res, "new_request.html")
);

// Correct file name
app.get("/request/success", requireRole("end_user"), (req, res) =>
  sendView(res, "request_successful.html")
);

/* -------------------------------------------------------
   AUTH ROUTES
---------------------------------------------------------*/
app.post("/register", (req, res) => {
  const { full_name, email, password, role } = req.body;

  db.query(
    "INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, ?)",
    [full_name, email, password, role],
    (err) => {
      if (err) {
        console.log(err);
        return res.send("Error: Email may already exist");
      }
      res.redirect("/login");
    }
  );
});

app.post("/login", (req, res) => {
  let { email, password } = req.body;

  email = (email || "").trim().toLowerCase();
  password = (password || "").trim();

  console.log("LOGIN ATTEMPT:", { email, password });

  const sql = "SELECT * FROM users WHERE LOWER(email) = ?";

  db.query(sql, [email], (err, results) => {
    if (err) {
      console.error("Login error:", err);
      return res.status(500).send("Server error during login.");
    }

    // USER NOT FOUND
    if (results.length === 0) {
      return sendView(res, "error_user_not_found.html");
    }

    const user = results[0];
    const storedPassword = String(user.password || "").trim();

    if (password !== storedPassword) {
      return sendView(res, "error_incorrect_password.html");
    }

    req.session.user = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    };

    if (user.role === "end_user") return res.redirect("/user/dashboard");
    if (user.role === "staff") return res.redirect("/staff/dashboard");
    if (user.role === "manager") return res.redirect("/manager/dashboard");

    res.redirect("/login");
  });
});

/* -------------------------------------------------------
   LOGOUT
---------------------------------------------------------*/
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

/* -------------------------------------------------------
   USER DASHBOARD
---------------------------------------------------------*/
app.get("/user/dashboard", requireRole("end_user"), (req, res) =>
  sendView(res, "user_dashboard.html")
);

app.get("/api/me", requireLogin, (req, res) => {
  res.json(req.session.user);
});

// Get logged-in user's requests
app.get("/api/my-requests", requireRole("end_user"), (req, res) => {
  const userId = req.session.user.id;

  db.query(
    "SELECT * FROM requests WHERE created_by = ? ORDER BY created_at DESC",
    [userId],
    (err, rows) => {
      if (err) throw err;
      res.json(rows);
    }
  );
});

// Submit new request
app.post("/request/new", requireRole("end_user"), (req, res) => {
  const { title, description, category, priority, location } = req.body;

  const confirmationCode =
    "REQ-" + Math.random().toString(36).substr(2, 8).toUpperCase();

  db.query(
    `INSERT INTO requests 
    (title, description, category, priority, location, status, created_by, confirmation_code, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, NOW(), NOW())`,
    [
      title,
      description,
      category,
      priority,
      location,
      req.session.user.id,
      confirmationCode,
    ],
    (err) => {
      if (err) throw err;

      req.session.lastConfirmation = confirmationCode;
      res.redirect("/request/success");
    }
  );
});

// Confirmation API
app.get("/api/last-confirmation", requireRole("end_user"), (req, res) => {
  res.json({ code: req.session.lastConfirmation || null });
});

/* -------------------------------------------------------
   STAFF DASHBOARD
---------------------------------------------------------*/
app.get("/staff/dashboard", requireRole("staff"), (req, res) =>
  sendView(res, "staff_dashboard.html")
);

// Staff view ALL requests (with optional filter)
app.get("/api/requests", requireRole("staff"), (req, res) => {
  const { status } = req.query;

  let sql = `
    SELECT 
      r.id,
      r.title,
      r.category,
      r.priority,
      r.status,
      r.created_at,
      u.full_name AS created_by_name
    FROM requests r
    JOIN users u ON r.created_by = u.id
  `;

  const params = [];

  if (status && status !== "All") {
    sql += " WHERE r.status = ?";
    params.push(status);
  }

  sql += " ORDER BY r.created_at DESC";

  db.query(sql, params, (err, rows) => {
    if (err) throw err;
    res.json(rows);
  });
});

// Staff update status
app.post("/api/requests/:id/status", requireRole("staff"), (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  db.query(
    "UPDATE requests SET status = ?, updated_at = NOW() WHERE id = ?",
    [status, id],
    (err) => {
      if (err) throw err;
      res.json({ success: true });
    }
  );
});

/* -------------------------------------------------------
   MANAGER DASHBOARD
---------------------------------------------------------*/
app.get("/manager/dashboard", requireRole("manager"), (req, res) =>
  sendView(res, "manager_dashboard.html")
);

// Manager stats
app.get("/api/stats", requireRole("manager"), (req, res) => {
  const stats = {};

  db.query("SELECT COUNT(*) AS total FROM requests", (err, totalRows) => {
    if (err) throw err;
    stats.total = totalRows[0].total;

    db.query("SELECT COUNT(*) AS pending FROM requests WHERE status = 'Pending'",
      (err2, pendRows) => {
        if (err2) throw err2;
        stats.pending = pendRows[0].pending;

        db.query("SELECT COUNT(*) AS in_progress FROM requests WHERE status = 'In Progress'",
          (err3, progRows) => {
            if (err3) throw err3;
            stats.in_progress = progRows[0].in_progress;

            db.query("SELECT COUNT(*) AS resolved FROM requests WHERE status = 'Resolved'",
              (err4, resRows) => {
                if (err4) throw err4;
                stats.resolved = resRows[0].resolved;
                res.json(stats);
              });
          });
      });
  });
});
// Export all requests as CSV
app.get("/api/export-csv", requireRole("manager"), (req, res) => {
  const sql = "SELECT * FROM requests";

  db.query(sql, (err, rows) => {
    if (err) throw err;

    let csv = "ID,Title,Category,Priority,Status,Created_At,User_ID\n";

    rows.forEach(r => {
      csv += `${r.id},"${r.title}",${r.category},${r.priority},${r.status},${r.created_at},${r.created_by}\n`;
    });

    res.header("Content-Type", "text/csv");
    res.attachment("service_requests.csv");
    return res.send(csv);
  });
});


// Requests over time chart
app.get("/api/requests-over-time", requireRole("manager"), (req, res) => {
  const sql = `
    SELECT DATE(created_at) AS date, COUNT(*) AS count
    FROM requests
    GROUP BY DATE(created_at)
    ORDER BY DATE(created_at)
  `;

  db.query(sql, (err, rows) => {
    if (err) throw err;
    res.json(rows);
  });
});


// Category stats chart
app.get("/api/category-stats", requireRole("manager"), (req, res) => {
  const sql = `
    SELECT category, COUNT(*) AS count
    FROM requests
    GROUP BY category
  `;

  db.query(sql, (err, rows) => {
    if (err) throw err;
    res.json(rows);
  });
});

/* -------------------------------------------------------
   START SERVER
---------------------------------------------------------*/
app.listen(3000, () => {
  console.log("🚀 Server running at http://localhost:3000");
});

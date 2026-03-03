// ==============================
// Mini API Client (app.js)
// HTML id'leriyle %100 uyumlu
// json-server (db.json) uyumlu
// GET / POST / PATCH / DELETE
// ==============================

const $ = (id) => document.getElementById(id);

// ---------- Helpers ----------
function safeJsonParse(text) {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

function showOutput(data) {
  const out = $("output");
  if (!out) return;
  out.textContent = JSON.stringify(data, null, 2);
}

function setMeta(statusText, timeText) {
  const statusEl = $("statusBadge");
  const timeEl = $("timeBadge");
  if (statusEl) statusEl.textContent = statusText;
  if (timeEl) timeEl.textContent = timeText;
}

function clearList() {
  const list = $("listOut");
  if (list) list.innerHTML = "";
}

function renderList(posts) {
  const list = $("listOut");
  if (!list) return;

  clearList();
  if (!Array.isArray(posts)) return;

  posts.slice(0, 20).forEach((p) => {
    const li = document.createElement("li");
    li.textContent = `#${p.id} — ${p.title}`;
    list.appendChild(li);
  });
}

function getBaseUrl() {
  const input = $("baseUrl");
  const v = (input?.value || "").trim().replace(/\/+$/, "");
  return v;
}

function initBaseUrl() {
  const input = $("baseUrl");
  if (!input) return;

  const saved = localStorage.getItem("baseUrl");
  input.value = saved ? saved : "http://localhost:3000";

  input.addEventListener("input", () => {
    localStorage.setItem("baseUrl", input.value.trim());
  });
}

function getPostId() {
  // HTML input type="number" olduğu için sadece sayısal değer girebiliyorsun.
  // Ama db.json'da id'lerin bazıları string (d1df gibi).
  // Bu fonksiyon en azından boşluk/boş olma kontrolünü yapar.
  const el = $("postId");
  const id = String(el?.value ?? "").trim();
  return id;
}

// ---------- Core request ----------
async function request(method, path, body = null) {
  let baseUrl = getBaseUrl();
  if (!baseUrl) {
    // kullanıcı boş bıraktıysa default basalım
    baseUrl = "http://localhost:3000";
    const input = $("baseUrl");
    if (input) input.value = baseUrl;
  }

  const url = baseUrl + path;

  const options = {
    method,
    headers: {},
  };

  if (body !== null) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const t0 = performance.now();

  try {
    console.log("REQUEST =>", method, url, options);

    const res = await fetch(url, options);
    const t1 = performance.now();

    setMeta(`Status: ${res.status} ${res.statusText}`, `Time: ${Math.round(t1 - t0)} ms`);

    const text = await res.text();
    const data = safeJsonParse(text);

    if (!res.ok) {
      // Sunucu cevap verdi ama hata döndü (404/500 vs.)
      showOutput({
        error: true,
        type: "HTTP_ERROR",
        message: "Sunucu cevap verdi ama istek başarısız.",
        status: res.status,
        statusText: res.statusText,
        url,
        data,
        hint:
          res.status === 404
            ? "404: Endpoint yanlış olabilir. json-server için /posts ve /posts/:id olmalı."
            : "Sunucu hata döndürdü. Terminalde json-server loglarına bak.",
      });
      return null;
    }

    showOutput(data);
    return data;
  } catch (e) {
    // Tarayıcı URL'e hiç ulaşamadı: server kapalı, port yanlış, CORS, mixed content vb.
    setMeta("Status: ERROR", "Time: -");

    const msg = (e && e.message) ? e.message : "Failed to fetch";

    showOutput({
      error: true,
      type: "FETCH_FAILED",
      message: msg,
      url,
      quickChecks: [
        "1) json-server açık mı? Terminalde çalışıyor mu?",
        "2) Port doğru mu? Base URL http://localhost:3000 olmalı (sen öyle ayarlamışsın).",
        "3) Tarayıcıya http://localhost:3000/posts yazınca JSON geliyor mu?",
        "4) Live Server kullanıyorsan bazen CORS/mixed content olabilir (Console'da CORS yazar).",
      ],
    });

    console.error("FETCH ERROR =>", e);
    return null;
  }
}

// ---------- Actions ----------
async function actionGetPosts() {
  const data = await request("GET", "/posts");
  if (Array.isArray(data)) renderList(data);
}

async function actionGetPostById() {
  clearList();

  const id = getPostId();
  if (!id) {
    showOutput({ error: true, message: "Post ID boş olamaz." });
    return;
  }

  await request("GET", `/posts/${encodeURIComponent(id)}`);
}

async function actionCreate() {
  clearList();

  const titleEl = $("title");
  const bodyEl = $("body");
  const userIdEl = $("userId");

  const title = (titleEl?.value || "").trim();
  const body = (bodyEl?.value || "").trim();
  const userId = Number((userIdEl?.value || "").trim());

  if (!title || !body || !Number.isFinite(userId)) {
    showOutput({ error: true, message: "Title, Body ve User ID zorunlu. User ID sayı olmalı." });
    return;
  }

  // Not: db.json'da id'lerin string. json-server yeni kayıtta sayı id de üretebilir.
  // Bu sorun değil; GET hepsini döndürür.
  const created = await request("POST", "/posts", { title, body, userId });

  if (created) {
    await actionGetPosts();
  }
}

async function actionPatchUpdate() {
  clearList();

  const id = getPostId();
  if (!id) {
    showOutput({ error: true, message: "Post ID boş olamaz." });
    return;
  }

  const patchTitleEl = $("patchTitle");
  const newTitle = (patchTitleEl?.value || "").trim();

  if (!newTitle) {
    showOutput({ error: true, message: "New Title boş olamaz." });
    return;
  }

  const updated = await request("PATCH", `/posts/${encodeURIComponent(id)}`, { title: newTitle });

  if (updated) {
    await request("GET", `/posts/${encodeURIComponent(id)}`);
    await actionGetPosts();
  }
}

async function actionDelete() {
  clearList();

  const id = getPostId();
  if (!id) {
    showOutput({ error: true, message: "Post ID boş olamaz." });
    return;
  }

  const res = await request("DELETE", `/posts/${encodeURIComponent(id)}`);

  if (res !== null) {
    showOutput({ success: true, message: `Post #${id} silindi (DELETE).` });
    await actionGetPosts();
  }
}

// ---------- Wire buttons ----------
window.addEventListener("DOMContentLoaded", () => {
  initBaseUrl();
  setMeta("Status: -", "Time: -");
  showOutput({});

  const btnGetPosts = $("btnGetPosts");
  const btnGetPost = $("btnGetPost");
  const btnCreate = $("btnCreate");
  const btnUpdate = $("btnUpdate");
  const btnDelete = $("btnDelete");

  if (btnGetPosts) btnGetPosts.addEventListener("click", actionGetPosts);
  if (btnGetPost) btnGetPost.addEventListener("click", actionGetPostById);
  if (btnCreate) btnCreate.addEventListener("click", actionCreate);
  if (btnUpdate) btnUpdate.addEventListener("click", actionPatchUpdate);
  if (btnDelete) btnDelete.addEventListener("click", actionDelete);
});
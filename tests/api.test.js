const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createAppServer } = require("../src/server");

function startTestServer() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mas-api-test-"));
  const dbPath = path.join(tempDir, "test.db");
  const { server } = createAppServer({ dbPath });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}`;
      const cleanup = () =>
        new Promise((done) => {
          server.close(() => {
            fs.rmSync(tempDir, { recursive: true, force: true });
            done();
          });
        });
      resolve({ baseUrl, cleanup });
    });
  });
}

test("API health check and static UI routes respond properly", async (t) => {
  const { baseUrl, cleanup } = await startTestServer();
  t.after(cleanup);

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.deepEqual(health, { ok: true, database: "sqlite" });

  const uiRes = await fetch(`${baseUrl}/`);
  assert.equal(uiRes.status, 200);
  const html = await uiRes.text();
  assert.match(html, /Meet a Scientist/);

  const cssRes = await fetch(`${baseUrl}/styles.css`);
  assert.equal(cssRes.status, 200);
  const jsRes = await fetch(`${baseUrl}/app.js`);
  assert.equal(jsRes.status, 200);

  // Server-only source files should not be exposed statically
  const dbSourceRes = await fetch(`${baseUrl}/src/db.js`);
  assert.equal(dbSourceRes.status, 404);
});

test("GET /api/scientists seeds SQLite and enforces draft visibility by role", async (t) => {
  const { baseUrl, cleanup } = await startTestServer();
  t.after(cleanup);

  // Visitor cannot bypass draft filtering even with includeDrafts=true
  const visitorRes = await fetch(`${baseUrl}/api/scientists?includeDrafts=true`);
  assert.equal(visitorRes.status, 200);
  const visitorData = await visitorRes.json();
  assert.equal(visitorData.scientists.length, 9);
  assert.equal(
    visitorData.scientists.some((s) => s.publicationStatus !== "published"),
    false,
  );

  // Admin receives both published and draft profiles
  const adminRes = await fetch(`${baseUrl}/api/scientists?includeDrafts=true`, {
    headers: { "X-User-Role": "admin" },
  });
  assert.equal(adminRes.status, 200);
  const adminData = await adminRes.json();
  assert.equal(adminData.scientists.length, 10);

  // Query, field, and location filtering
  const filteredRes = await fetch(
    `${baseUrl}/api/scientists?q=swarm&field=Robotics&location=austin`,
  );
  const filteredData = await filteredRes.json();
  assert.equal(filteredData.scientists.length, 1);
  assert.equal(filteredData.scientists[0].name, "Dr. Elena Rostova");
});

test("POST /api/scientists enforces roles, validates input, and persists to SQLite", async (t) => {
  const { baseUrl, cleanup } = await startTestServer();
  t.after(cleanup);

  const validPayload = {
    name: "Dr. Grace Hopper",
    researchField: "Computer Science",
    institution: "Yale University",
    city: "New Haven",
    region: "Connecticut",
    researchInterests: ["Compilers", "COBOL"],
    bio: "Pioneer of machine-independent programming languages.",
    website: "https://example.edu/~ghopper",
    contactMethod: "grace@example.edu",
    publicationStatus: "published",
  };

  // Visitor is forbidden
  const visitorRes = await fetch(`${baseUrl}/api/scientists`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-Role": "visitor" },
    body: JSON.stringify(validPayload),
  });
  assert.equal(visitorRes.status, 403);

  // Validation rejects missing fields and invalid URL/email
  const invalidRes = await fetch(`${baseUrl}/api/scientists`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-Role": "scientist" },
    body: JSON.stringify({
      name: "",
      website: "not-a-url",
      contactMethod: "bad-email",
    }),
  });
  assert.equal(invalidRes.status, 400);
  const invalidData = await invalidRes.json();
  assert.ok(Array.isArray(invalidData.errors));
  assert.ok(invalidData.errors.length >= 3);

  // Scientist role creates profile as draft even if payload requested published
  const createRes = await fetch(`${baseUrl}/api/scientists`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-Role": "scientist" },
    body: JSON.stringify(validPayload),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.scientist.name, "Dr. Grace Hopper");
  assert.equal(created.scientist.publicationStatus, "draft");

  // Draft is hidden from visitor GET, visible to admin GET
  const visitorGet = await fetch(`${baseUrl}/api/scientists/${created.scientist.id}`);
  assert.equal(visitorGet.status, 404);

  const adminGet = await fetch(`${baseUrl}/api/scientists/${created.scientist.id}`, {
    headers: { "X-User-Role": "admin" },
  });
  assert.equal(adminGet.status, 200);
});

test("PATCH /api/scientists/:id and POST /like persist updates in SQLite", async (t) => {
  const { baseUrl, cleanup } = await startTestServer();
  t.after(cleanup);

  // Scientist cannot publish draft profile #4
  const forbiddenPublish = await fetch(`${baseUrl}/api/scientists/4`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "X-User-Role": "scientist" },
    body: JSON.stringify({ publicationStatus: "published" }),
  });
  assert.equal(forbiddenPublish.status, 403);

  // Admin publishes profile #4
  const adminPublish = await fetch(`${baseUrl}/api/scientists/4`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "X-User-Role": "admin" },
    body: JSON.stringify({ publicationStatus: "published" }),
  });
  assert.equal(adminPublish.status, 200);
  const publishedData = await adminPublish.json();
  assert.equal(publishedData.scientist.publicationStatus, "published");

  // Visitor can now see 10 published profiles
  const visitorList = await fetch(`${baseUrl}/api/scientists`);
  const listData = await visitorList.json();
  assert.equal(listData.scientists.length, 10);

  // Persistent likes
  const beforeLikes = listData.scientists.find((s) => s.id === 1).likesCount;
  const likeRes = await fetch(`${baseUrl}/api/scientists/1/like`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ delta: 1 }),
  });
  assert.equal(likeRes.status, 200);
  const likedData = await likeRes.json();
  assert.equal(likedData.scientist.likesCount, beforeLikes + 1);
});

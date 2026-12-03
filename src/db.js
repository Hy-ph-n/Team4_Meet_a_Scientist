const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { scientists: seedScientists } = require("./scientists");
const { searchScientists } = require("./searchScientists");

const DEFAULT_DB_PATH = process.env.SCIENTISTS_DB_PATH ||
  path.join(__dirname, "..", "data", "scientists.db");
const URL_PATTERN = /^https?:\/\/.+/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes researchInterests input into a trimmed string array.
 */
function normalizeInterests(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Converts a SQLite row into a plain scientist profile object.
 */
function deserializeRow(row) {
  if (!row) return null;
  let parsedInterests = [];
  try {
    const parsed = JSON.parse(row.researchInterests);
    parsedInterests = Array.isArray(parsed) ? parsed : [];
  } catch {
    parsedInterests = normalizeInterests(row.researchInterests);
  }

  return {
    id: Number(row.id),
    name: row.name,
    researchInterests: parsedInterests,
    institution: row.institution,
    researchField: row.researchField,
    city: row.city,
    region: row.region,
    publicationStatus: row.publicationStatus,
    bio: row.bio || "",
    website: row.website || undefined,
    publicationsLink: row.publicationsLink || undefined,
    contactMethod: row.contactMethod || undefined,
    likesCount: Number(row.likesCount ?? 0),
  };
}

/**
 * Validates scientist input fields for create or full-update operations.
 */
function validateScientistInput(payload) {
  const errors = [];
  if (!payload || typeof payload !== "object") {
    return { valid: false, errors: ["Request body must be a JSON object."] };
  }

  const name = String(payload.name || "").trim();
  const researchField = String(payload.researchField || "").trim();
  const institution = String(payload.institution || "").trim();
  const city = String(payload.city || "").trim();
  const region = String(payload.region || "").trim();
  const interests = normalizeInterests(payload.researchInterests);
  const bio = payload.bio ? String(payload.bio).trim() : "";
  const website = payload.website ? String(payload.website).trim() : "";
  const publicationsLink = payload.publicationsLink
    ? String(payload.publicationsLink).trim()
    : "";
  const contactMethod = payload.contactMethod
    ? String(payload.contactMethod).trim()
    : "";

  if (!name) errors.push("Full Name is required.");
  if (!researchField) errors.push("Research Field is required.");
  if (!institution) errors.push("Institution is required.");
  if (!city) errors.push("City is required.");
  if (!region) errors.push("State / Region is required.");
  if (interests.length === 0) {
    errors.push("At least one research interest is required.");
  }

  if (website && !URL_PATTERN.test(website)) {
    errors.push("Website URL must begin with http:// or https://");
  }
  if (publicationsLink && !URL_PATTERN.test(publicationsLink)) {
    errors.push("Publications Link must begin with http:// or https://");
  }
  if (contactMethod && !EMAIL_PATTERN.test(contactMethod)) {
    errors.push("Contact Email must be a valid email address.");
  }

  if (
    payload.publicationStatus !== undefined &&
    payload.publicationStatus !== "published" &&
    payload.publicationStatus !== "draft"
  ) {
    errors.push("Publication status must be 'published' or 'draft'.");
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      name,
      researchField,
      institution,
      city,
      region,
      researchInterests: interests,
      bio,
      website: website || null,
      publicationsLink: publicationsLink || null,
      contactMethod: contactMethod || null,
      publicationStatus: payload.publicationStatus,
    },
  };
}

/**
 * Opens (and initializes/seeds if empty) the SQLite scientists database.
 */
function createDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS scientists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      researchInterests TEXT NOT NULL,
      institution TEXT NOT NULL,
      researchField TEXT NOT NULL,
      city TEXT NOT NULL,
      region TEXT NOT NULL,
      publicationStatus TEXT NOT NULL DEFAULT 'draft',
      bio TEXT NOT NULL DEFAULT '',
      website TEXT,
      publicationsLink TEXT,
      contactMethod TEXT,
      likesCount INTEGER NOT NULL DEFAULT 15,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const countRow = db.prepare("SELECT COUNT(*) AS count FROM scientists").get();
  if (Number(countRow.count) === 0) {
    const insert = db.prepare(`
      INSERT INTO scientists (
        id, name, researchInterests, institution, researchField,
        city, region, publicationStatus, bio, website,
        publicationsLink, contactMethod, likesCount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of seedScientists) {
      const initialLikes = 12 + ((s.id * 7) % 28);
      insert.run(
        s.id,
        s.name,
        JSON.stringify(normalizeInterests(s.researchInterests)),
        s.institution,
        s.researchField,
        s.city,
        s.region,
        s.publicationStatus || "draft",
        s.bio || "",
        s.website || null,
        s.publicationsLink || null,
        s.contactMethod || null,
        initialLikes,
      );
    }
  }

  return db;
}

/**
 * Lists scientists from SQLite filtered through searchScientists.
 */
function listScientists(db, options = {}) {
  const rows = db.prepare("SELECT * FROM scientists ORDER BY id ASC").all();
  const allProfiles = rows.map(deserializeRow);
  return searchScientists(allProfiles, options);
}

/**
 * Fetches a single scientist profile by numeric ID.
 */
function getScientistById(db, id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;
  const row = db
    .prepare("SELECT * FROM scientists WHERE id = ?")
    .get(numericId);
  return deserializeRow(row);
}

/**
 * Inserts a new scientist profile into SQLite with role-enforced publication status.
 */
function createScientist(db, payload, role = "scientist") {
  const validation = validateScientistInput(payload);
  if (!validation.valid) {
    return { errors: validation.errors };
  }

  const { data } = validation;
  const status =
    role === "admin" && data.publicationStatus
      ? data.publicationStatus
      : role === "admin"
        ? "published"
        : "draft";

  const result = db
    .prepare(`
      INSERT INTO scientists (
        name, researchInterests, institution, researchField,
        city, region, publicationStatus, bio, website,
        publicationsLink, contactMethod, likesCount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.name,
      JSON.stringify(data.researchInterests),
      data.institution,
      data.researchField,
      data.city,
      data.region,
      status,
      data.bio,
      data.website,
      data.publicationsLink,
      data.contactMethod,
      1,
    );

  return { scientist: getScientistById(db, result.lastInsertRowid) };
}

/**
 * Updates an existing scientist profile or toggles publication status (admin only).
 */
function updateScientist(db, id, payload, role = "scientist") {
  const existing = getScientistById(db, id);
  if (!existing) return { notFound: true };

  if (!payload || typeof payload !== "object") {
    return { errors: ["Request body must be a JSON object."] };
  }

  const isStatusOnlyPatch =
    Object.keys(payload).length === 1 &&
    payload.publicationStatus !== undefined;

  if (isStatusOnlyPatch) {
    if (role !== "admin") {
      return { forbidden: "Only admins can change publication status." };
    }
    if (
      payload.publicationStatus !== "published" &&
      payload.publicationStatus !== "draft"
    ) {
      return { errors: ["Publication status must be 'published' or 'draft'."] };
    }

    db.prepare(
      "UPDATE scientists SET publicationStatus = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(payload.publicationStatus, existing.id);

    return { scientist: getScientistById(db, existing.id) };
  }

  const merged = {
    ...existing,
    ...payload,
  };
  const validation = validateScientistInput(merged);
  if (!validation.valid) {
    return { errors: validation.errors };
  }

  const { data } = validation;
  const nextStatus =
    role === "admin" && data.publicationStatus
      ? data.publicationStatus
      : existing.publicationStatus;

  db.prepare(`
    UPDATE scientists
    SET name = ?,
        researchInterests = ?,
        institution = ?,
        researchField = ?,
        city = ?,
        region = ?,
        publicationStatus = ?,
        bio = ?,
        website = ?,
        publicationsLink = ?,
        contactMethod = ?,
        updatedAt = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    data.name,
    JSON.stringify(data.researchInterests),
    data.institution,
    data.researchField,
    data.city,
    data.region,
    nextStatus,
    data.bio,
    data.website,
    data.publicationsLink,
    data.contactMethod,
    existing.id,
  );

  return { scientist: getScientistById(db, existing.id) };
}

/**
 * Adjusts persistent like count for a scientist profile.
 */
function adjustLikes(db, id, delta) {
  const existing = getScientistById(db, id);
  if (!existing) return null;
  const step = delta >= 0 ? 1 : -1;
  const nextLikes = Math.max(0, existing.likesCount + step);

  db.prepare(
    "UPDATE scientists SET likesCount = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?",
  ).run(nextLikes, existing.id);

  return getScientistById(db, existing.id);
}

module.exports = {
  DEFAULT_DB_PATH,
  createDatabase,
  listScientists,
  getScientistById,
  createScientist,
  updateScientist,
  adjustLikes,
  validateScientistInput,
};

// State
let currentRole = "visitor";
let currentView = "feed";
let currentFeedTab = "all";
let adminStatusFilter = "all";
let activeModalScientist = null;
let toastTimer = null;
let apiAvailable = false;
let profileList = [...scientists];
let nextProfileId = Math.max(...scientists.map((s) => s.id), 0) + 1;

// Social interaction state (session)
const followingIds = new Set();
const savedIds = new Set();
const likedIds = new Set();
const baseLikesMap = new Map(
  scientists.map((s) => [s.id, 12 + ((s.id * 7) % 28)]),
);

const apiStatusNote = document.querySelector("#api-status-note");

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-User-Role": currentRole,
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || "API request failed");
    err.errors = data.errors;
    err.status = response.status;
    throw err;
  }
  return data;
}

function updateApiStatusBadge(connected) {
  if (!apiStatusNote) return;
  if (connected) {
    apiStatusNote.textContent = "● SQLite API Connected";
    apiStatusNote.classList.add("connected");
  } else {
    apiStatusNote.textContent = "Local preview mode";
    apiStatusNote.classList.remove("connected");
  }
}

async function syncProfilesFromApi() {
  if (!apiAvailable) return;
  const includeDrafts = currentRole === "admin" ? "true" : "false";
  const data = await apiRequest(`/api/scientists?includeDrafts=${includeDrafts}`);
  profileList = data.scientists || [];
  for (const s of profileList) {
    if (typeof s.likesCount === "number") {
      baseLikesMap.set(s.id, s.likesCount);
    }
  }
  populateFieldOptions();
  renderStoriesStrip();
  renderRightSidebar();
  updateMetricsAndCounts();
  runSearch();
}

// Elements
const brandReset = document.querySelector("#brand-reset");
const topbarQueryInput = document.querySelector("#topbar-query");
const form = document.querySelector("#search-form");
const queryInput = document.querySelector("#query");
const fieldInput = document.querySelector("#research-field");
const locationInput = document.querySelector("#location");
const sortInput = document.querySelector("#sort-by");
const resultsElement = document.querySelector("#results");
const countElement = document.querySelector("#result-count");
const activeFiltersElement = document.querySelector("#active-filters");
const clearButton = document.querySelector("#clear");
const quickChipsContainer = document.querySelector("#quick-chips");
const toastElement = document.querySelector("#toast");

// Social layout elements
const storiesStrip = document.querySelector("#stories-strip");
const composerCard = document.querySelector("#composer-card");
const composerTrigger = document.querySelector("#composer-trigger");
const trendingTopicsContainer = document.querySelector("#trending-topics");
const suggestedScientistsContainer = document.querySelector("#suggested-scientists");
const sideNavItems = document.querySelectorAll(".side-nav-item");
const navFollowingCount = document.querySelector("#nav-following-count");
const navSavedCount = document.querySelector("#nav-saved-count");

// Metrics & Role elements
const metricProfiles = document.querySelector("#metric-profiles");
const metricFields = document.querySelector("#metric-fields");
const metricFollowing = document.querySelector("#metric-following");
const metricInstitutions = document.querySelector("#metric-institutions");
const viewButtons = document.querySelectorAll(".view-btn");
const rolePills = document.querySelectorAll(".role-pill");
const roleAvatar = document.querySelector("#role-avatar");
const roleHandle = document.querySelector("#role-handle");
const roleBanner = document.querySelector("#role-banner");
const roleStatusBadge = document.querySelector("#role-status-badge");
const roleStatusDescription = document.querySelector("#role-status-description");
const addProfileBtn = document.querySelector("#add-profile-btn");
const addProfileBtnLabel = document.querySelector("#add-profile-btn-label");
const adminStatusFilterButtons = document.querySelectorAll(".mini-seg-btn");
const draftCountNum = document.querySelector("#draft-count-num");

// Detail Modal elements (FR-01)
const profileModal = document.querySelector("#profile-modal");
const modalBanner = document.querySelector("#modal-banner");
const modalCloseBtn = document.querySelector("#modal-close");
const modalAvatar = document.querySelector("#modal-avatar");
const modalName = document.querySelector("#modal-name");
const modalField = document.querySelector("#modal-field");
const modalStatusBadge = document.querySelector("#modal-status-badge");
const modalAffiliation = document.querySelector("#modal-affiliation");
const modalBio = document.querySelector("#modal-bio");
const modalInterests = document.querySelector("#modal-interests");
const modalLinks = document.querySelector("#modal-links");
const modalFollowBtn = document.querySelector("#modal-follow-btn");
const modalEditBtn = document.querySelector("#modal-edit-btn");

// Editor Modal elements (FR-04)
const editorModal = document.querySelector("#editor-modal");
const editorForm = document.querySelector("#editor-form");
const editorTitle = document.querySelector("#editor-title");
const editorCloseBtn = document.querySelector("#editor-close");
const editorCancelBtn = document.querySelector("#editor-cancel-btn");
const editorErrors = document.querySelector("#editor-errors");
const editorProfileId = document.querySelector("#editor-profile-id");
const editorName = document.querySelector("#editor-name");
const editorField = document.querySelector("#editor-field");
const editorInstitution = document.querySelector("#editor-institution");
const editorCity = document.querySelector("#editor-city");
const editorRegion = document.querySelector("#editor-region");
const editorInterests = document.querySelector("#editor-interests");
const editorBio = document.querySelector("#editor-bio");
const editorWebsite = document.querySelector("#editor-website");
const editorPublications = document.querySelector("#editor-publications");
const editorEmail = document.querySelector("#editor-email");
const editorStatus = document.querySelector("#editor-status");
const editorStatusContainer = document.querySelector("#editor-status-container");
const fieldsDatalist = document.querySelector("#fields-datalist");

// Discipline color palette
const FIELD_THEMES = {
  "computer science": { bg: "#eff6ff", text: "#1e40af", border: "#bfdbfe", ring: "linear-gradient(135deg, #2563eb, #38bdf8)" },
  "environmental science": { bg: "#ecfdf5", text: "#065f46", border: "#a7f3d0", ring: "linear-gradient(135deg, #059669, #34d399)" },
  "health science": { bg: "#f0fdfa", text: "#115e59", border: "#99f6e4", ring: "linear-gradient(135deg, #0d9488, #2dd4bf)" },
  "astrophysics": { bg: "#f5f3ff", text: "#5b21b6", border: "#ddd6fe", ring: "linear-gradient(135deg, #7c3aed, #ec4899)" },
  "chemistry": { bg: "#fffbeb", text: "#92400e", border: "#fde68a", ring: "linear-gradient(135deg, #d97706, #fbbf24)" },
  "marine biology": { bg: "#f0f9ff", text: "#075985", border: "#bae6fd", ring: "linear-gradient(135deg, #0284c7, #22d3ee)" },
  "neuroscience": { bg: "#fdf4ff", text: "#86198f", border: "#f5d0fe", ring: "linear-gradient(135deg, #c026d3, #f472b6)" },
  "data science": { bg: "#eef2ff", text: "#3730a3", border: "#c7d2fe", ring: "linear-gradient(135deg, #4f46e5, #818cf8)" },
  "robotics": { bg: "#fff1f2", text: "#9f1239", border: "#fecdd3", ring: "linear-gradient(135deg, #e11d48, #fb7185)" },
  "engineering": { bg: "#fff7ed", text: "#9a3412", border: "#fed7aa", ring: "linear-gradient(135deg, #ea580c, #fb923c)" },
  default: { bg: "#f1f5f9", text: "#334155", border: "#cbd5e1", ring: "linear-gradient(135deg, #475569, #94a3b8)" },
};

const SVG_ICONS = {
  building:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"></path><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"></path><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"></path></svg>',
  pin:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
  heart:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>',
  bookmark:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"></path></svg>',
  verified:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.2 14.2-3.6-3.6 1.4-1.4 2.2 2.2 5-5 1.4 1.4-6.4 6.4z"></path></svg>',
  globe:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
  fileText:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>',
  mail:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg>',
  searchOff:
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>',
};

function getFieldTheme(field) {
  if (!field) return FIELD_THEMES.default;
  const key = String(field).trim().toLowerCase();
  return FIELD_THEMES[key] || FIELD_THEMES.default;
}

function getInitials(name) {
  if (!name) return "?";
  const clean = name.replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s+/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getHandle(name) {
  const clean = String(name || "researcher")
    .replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
  return `@${clean || "researcher"}`;
}

function formatHashtag(text) {
  return `#${String(text).trim().replace(/[^a-zA-Z0-9]+/g, "")}`;
}

function getVisibleBaseProfiles() {
  return currentRole === "admin"
    ? profileList
    : profileList.filter((s) => s.publicationStatus === "published");
}

function showToast(message, isError = false) {
  if (!toastElement) return;
  if (toastTimer) clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.className = `toast ${isError ? "error" : "success"}`;
  toastElement.style.display = "block";
  toastTimer = setTimeout(() => {
    toastElement.style.display = "none";
  }, 3400);
}

function updateMetricsAndCounts() {
  const visible = getVisibleBaseProfiles();
  const fieldSet = new Set(visible.map((s) => s.researchField).filter(Boolean));
  const instSet = new Set(visible.map((s) => s.institution).filter(Boolean));

  if (metricProfiles) metricProfiles.textContent = String(visible.length);
  if (metricFields) metricFields.textContent = String(fieldSet.size);
  if (metricFollowing) metricFollowing.textContent = String(followingIds.size);
  if (metricInstitutions) metricInstitutions.textContent = String(instSet.size);
  if (navFollowingCount) navFollowingCount.textContent = String(followingIds.size);
  if (navSavedCount) navSavedCount.textContent = String(savedIds.size);

  if (draftCountNum) {
    const drafts = profileList.filter((s) => s.publicationStatus !== "published").length;
    draftCountNum.textContent = String(drafts);
  }
}

function renderStoriesStrip() {
  if (!storiesStrip) return;
  storiesStrip.replaceChildren();
  const visible = getVisibleBaseProfiles();

  for (const scientist of visible) {
    const theme = getFieldTheme(scientist.researchField);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "story-item";
    btn.title = `${scientist.name} — ${scientist.researchField}`;

    const ring = document.createElement("span");
    ring.className = "story-ring";
    ring.style.background = theme.ring;

    const avatar = document.createElement("span");
    avatar.className = "story-avatar";
    avatar.textContent = getInitials(scientist.name);
    avatar.style.backgroundColor = theme.bg;
    avatar.style.color = theme.text;
    ring.append(avatar);

    const shortName = document.createElement("span");
    shortName.className = "story-name";
    shortName.textContent = scientist.name.replace(/^(Dr\.|Prof\.)\s+/i, "").split(" ")[0];

    btn.append(ring, shortName);
    btn.addEventListener("click", () => openProfileModal(scientist));
    storiesStrip.append(btn);
  }
}

function renderRightSidebar() {
  const visible = getVisibleBaseProfiles();

  // Trending Disciplines
  if (trendingTopicsContainer) {
    trendingTopicsContainer.replaceChildren();
    const counts = new Map();
    for (const s of visible) {
      if (!s.researchField) continue;
      counts.set(s.researchField, (counts.get(s.researchField) || 0) + 1);
    }

    const sortedFields = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5);

    for (const [field, count] of sortedFields) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "trending-item";

      const nameSpan = document.createElement("span");
      nameSpan.className = "trending-name";
      nameSpan.textContent = formatHashtag(field);

      const countSpan = document.createElement("span");
      countSpan.className = "trending-count";
      countSpan.textContent = `${count} ${count === 1 ? "researcher" : "researchers"}`;

      btn.append(nameSpan, countSpan);
      btn.addEventListener("click", () => {
        fieldInput.value = fieldInput.value === field ? "" : field;
        updateQuickChipStates();
        runSearch();
      });
      trendingTopicsContainer.append(btn);
    }
  }

  // Researchers to Follow
  if (suggestedScientistsContainer) {
    suggestedScientistsContainer.replaceChildren();
    const suggestions = visible
      .filter((s) => s.publicationStatus === "published")
      .slice(0, 4);

    for (const scientist of suggestions) {
      const theme = getFieldTheme(scientist.researchField);
      const isFollowing = followingIds.has(scientist.id);

      const row = document.createElement("div");
      row.className = "suggested-item";

      const user = document.createElement("div");
      user.className = "suggested-user";

      const avatar = document.createElement("div");
      avatar.className = "suggested-avatar";
      avatar.textContent = getInitials(scientist.name);
      avatar.style.backgroundColor = theme.bg;
      avatar.style.color = theme.text;
      avatar.style.borderColor = theme.border;

      const info = document.createElement("div");
      info.className = "suggested-info";

      const nameBtn = document.createElement("button");
      nameBtn.type = "button";
      nameBtn.className = "suggested-name";
      nameBtn.textContent = scientist.name;
      nameBtn.addEventListener("click", () => openProfileModal(scientist));

      const fieldText = document.createElement("div");
      fieldText.className = "suggested-field";
      fieldText.textContent = scientist.researchField;

      info.append(nameBtn, fieldText);
      user.append(avatar, info);

      const followBtn = document.createElement("button");
      followBtn.type = "button";
      followBtn.className = `follow-btn${isFollowing ? " following" : ""}`;
      followBtn.textContent = isFollowing ? "Following" : "Follow";
      followBtn.addEventListener("click", () => toggleFollow(scientist));

      row.append(user, followBtn);
      suggestedScientistsContainer.append(row);
    }
  }
}

function toggleFollow(scientist) {
  if (followingIds.has(scientist.id)) {
    followingIds.delete(scientist.id);
    showToast(`Unfollowed ${scientist.name}.`);
  } else {
    followingIds.add(scientist.id);
    showToast(`Now following ${scientist.name}.`);
  }
  updateMetricsAndCounts();
  renderRightSidebar();
  runSearch();
}

async function toggleLike(scientist) {
  const wasLiked = likedIds.has(scientist.id);
  const delta = wasLiked ? -1 : 1;

  if (wasLiked) {
    likedIds.delete(scientist.id);
  } else {
    likedIds.add(scientist.id);
  }

  if (apiAvailable) {
    try {
      const data = await apiRequest(`/api/scientists/${scientist.id}/like`, {
        method: "POST",
        body: JSON.stringify({ delta }),
      });
      if (data.scientist) {
        scientist.likesCount = data.scientist.likesCount;
        baseLikesMap.set(scientist.id, data.scientist.likesCount);
      }
    } catch {
      // Revert optimistic toggle if API call fails
      if (wasLiked) likedIds.add(scientist.id);
      else likedIds.delete(scientist.id);
    }
  }

  runSearch();
}

function toggleSave(scientist) {
  if (savedIds.has(scientist.id)) {
    savedIds.delete(scientist.id);
    showToast(`Removed ${scientist.name} from Saved.`);
  } else {
    savedIds.add(scientist.id);
    showToast(`Saved ${scientist.name} to bookmarks.`);
  }
  updateMetricsAndCounts();
  runSearch();
}

function syncUrlParams() {
  const params = new URLSearchParams();
  if (queryInput.value.trim()) params.set("q", queryInput.value.trim());
  if (fieldInput.value) params.set("field", fieldInput.value);
  if (locationInput && locationInput.value.trim()) {
    params.set("location", locationInput.value.trim());
  }
  if (sortInput && sortInput.value !== "name-asc") {
    params.set("sort", sortInput.value);
  }
  if (currentRole !== "visitor") {
    params.set("role", currentRole);
  }

  const newUrl =
    window.location.pathname +
    (params.toString() ? `?${params.toString()}` : "");
  window.history.replaceState({}, "", newUrl);
}

function loadUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("q")) {
    queryInput.value = params.get("q");
    if (topbarQueryInput) topbarQueryInput.value = params.get("q");
  }
  if (params.has("field")) fieldInput.value = params.get("field");
  if (params.has("location") && locationInput) {
    locationInput.value = params.get("location");
  }
  if (params.has("sort") && sortInput) {
    sortInput.value = params.get("sort");
  }
  const requestedRole = params.get("role");
  if (requestedRole === "admin" || requestedRole === "scientist" || requestedRole === "visitor") {
    setRole(requestedRole);
  }
}

function setRole(newRole) {
  currentRole = newRole;

  rolePills.forEach((pill) => {
    const isActive = pill.dataset.role === newRole;
    pill.classList.toggle("active", isActive);
    pill.setAttribute("aria-checked", isActive ? "true" : "false");
  });

  if (newRole === "admin") {
    if (roleAvatar) roleAvatar.textContent = "AD";
    if (roleHandle) roleHandle.textContent = "@network.moderator";
    roleStatusBadge.textContent = "Admin Mode";
    roleStatusBadge.className = "badge badge-admin";
    roleStatusDescription.textContent =
      "Full moderation access: review drafts, edit profiles, and publish or unpublish.";
    addProfileBtn.style.display = "inline-flex";
    addProfileBtnLabel.textContent = "Post Profile";
    if (composerCard) composerCard.style.display = "flex";
    if (roleBanner) roleBanner.style.display = "flex";
  } else if (newRole === "scientist") {
    if (roleAvatar) roleAvatar.textContent = "SC";
    if (roleHandle) roleHandle.textContent = "@scientist.creator";
    roleStatusBadge.textContent = "Scientist Mode";
    roleStatusBadge.className = "badge badge-scientist";
    roleStatusDescription.textContent =
      "Contributor mode: publish new profile drafts and update researcher bios.";
    addProfileBtn.style.display = "inline-flex";
    addProfileBtnLabel.textContent = "Create Profile";
    if (composerCard) composerCard.style.display = "flex";
    if (roleBanner) roleBanner.style.display = "none";
  } else {
    if (roleAvatar) roleAvatar.textContent = "VS";
    if (roleHandle) roleHandle.textContent = "@community.guest";
    roleStatusBadge.textContent = "Visitor View";
    roleStatusBadge.className = "badge badge-visitor";
    roleStatusDescription.textContent =
      "Exploring published researchers across the community feed.";
    addProfileBtn.style.display = "none";
    if (composerCard) composerCard.style.display = "none";
    if (roleBanner) roleBanner.style.display = "none";
  }

  populateFieldOptions();
  renderStoriesStrip();
  renderRightSidebar();
  updateMetricsAndCounts();
  syncUrlParams();
  runSearch();

  if (apiAvailable) {
    syncProfilesFromApi().catch(() => {});
  }
}

function setView(view) {
  currentView = view === "grid" ? "grid" : "feed";
  resultsElement.classList.toggle("grid-view", currentView === "grid");
  resultsElement.classList.toggle("feed-view", currentView === "feed");
  viewButtons.forEach((btn) => {
    const isActive = btn.dataset.view === currentView;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
}

function setFeedTab(tab) {
  currentFeedTab = tab;
  sideNavItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.feedTab === tab);
  });
  runSearch();
}

function populateFieldOptions() {
  const baseProfiles = getVisibleBaseProfiles();
  const uniqueFields = Array.from(
    new Set(
      baseProfiles
        .map((s) => s.researchField)
        .filter(Boolean)
        .map((f) => f.trim()),
    ),
  ).sort();

  const allFieldsForDatalist = Array.from(
    new Set(
      profileList
        .map((s) => s.researchField)
        .filter(Boolean)
        .map((f) => f.trim()),
    ),
  ).sort();

  const currentVal = fieldInput.value;
  fieldInput.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = "All fields";
  fieldInput.append(allOption);

  for (const field of uniqueFields) {
    const opt = document.createElement("option");
    opt.value = field;
    opt.textContent = field;
    fieldInput.append(opt);
  }
  fieldInput.value = uniqueFields.includes(currentVal) ? currentVal : "";

  if (fieldsDatalist) {
    fieldsDatalist.replaceChildren();
    for (const field of allFieldsForDatalist) {
      const opt = document.createElement("option");
      opt.value = field;
      fieldsDatalist.append(opt);
    }
  }

  if (quickChipsContainer) {
    quickChipsContainer.replaceChildren();

    const allChip = document.createElement("button");
    allChip.type = "button";
    allChip.className = `quick-chip ${!fieldInput.value ? "active" : ""}`;
    allChip.textContent = "All Topics";
    allChip.addEventListener("click", () => {
      fieldInput.value = "";
      updateQuickChipStates();
      runSearch();
    });
    quickChipsContainer.append(allChip);

    for (const field of uniqueFields) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `quick-chip ${fieldInput.value === field ? "active" : ""}`;
      chip.textContent = field;
      chip.dataset.field = field;
      chip.addEventListener("click", () => {
        fieldInput.value = fieldInput.value === field ? "" : field;
        updateQuickChipStates();
        runSearch();
      });
      quickChipsContainer.append(chip);
    }
  }
}

function updateQuickChipStates() {
  if (!quickChipsContainer) return;
  const currentField = fieldInput.value;
  const chips = quickChipsContainer.querySelectorAll(".quick-chip");
  chips.forEach((chip) => {
    if (!chip.dataset.field) {
      chip.classList.toggle("active", !currentField);
    } else {
      chip.classList.toggle("active", chip.dataset.field === currentField);
    }
  });
}

function renderActiveFilters() {
  if (!activeFiltersElement) return;
  activeFiltersElement.replaceChildren();

  const pills = [];
  if (currentFeedTab !== "all") {
    pills.push({
      label: currentFeedTab === "following" ? "Following Only" : "Saved Only",
      clear: () => setFeedTab("all"),
    });
  }
  if (queryInput.value.trim()) {
    pills.push({
      label: `"${queryInput.value.trim()}"`,
      clear: () => {
        queryInput.value = "";
        if (topbarQueryInput) topbarQueryInput.value = "";
      },
    });
  }
  if (fieldInput.value) {
    pills.push({
      label: fieldInput.value,
      clear: () => {
        fieldInput.value = "";
        updateQuickChipStates();
      },
    });
  }
  if (locationInput && locationInput.value.trim()) {
    pills.push({
      label: `📍 ${locationInput.value.trim()}`,
      clear: () => {
        locationInput.value = "";
      },
    });
  }
  if (currentRole === "admin" && adminStatusFilter !== "all") {
    pills.push({
      label: `Status: ${adminStatusFilter}`,
      clear: () => {
        adminStatusFilter = "all";
        adminStatusFilterButtons.forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.statusFilter === "all");
        });
      },
    });
  }

  for (const item of pills) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "active-filter-pill";
    btn.textContent = `${item.label} ×`;
    btn.addEventListener("click", () => {
      item.clear();
      runSearch();
    });
    activeFiltersElement.append(btn);
  }
}

function openProfileModal(scientist) {
  if (!profileModal || !scientist) return;
  activeModalScientist = scientist;

  const theme = getFieldTheme(scientist.researchField);
  modalAvatar.textContent = getInitials(scientist.name);
  modalAvatar.style.backgroundColor = theme.bg;
  modalAvatar.style.color = theme.text;
  modalAvatar.style.borderColor = "#ffffff";

  if (modalBanner) {
    modalBanner.style.setProperty("--modal-tint", theme.bg);
  }

  modalName.textContent = scientist.name;
  modalField.textContent = scientist.researchField || "General Science";
  modalField.style.backgroundColor = "#ffffff";
  modalField.style.color = theme.text;
  modalField.style.border = `1px solid ${theme.border}`;

  if (currentRole === "admin") {
    modalStatusBadge.style.display = "inline-flex";
    modalStatusBadge.textContent =
      scientist.publicationStatus === "published" ? "Published" : "Draft";
    modalStatusBadge.className = `status-pill ${scientist.publicationStatus === "published" ? "status-published" : "status-draft"}`;
  } else {
    modalStatusBadge.style.display = "none";
  }

  const locationParts = [scientist.city, scientist.region].filter(Boolean).join(", ");
  modalAffiliation.textContent = locationParts
    ? `${getHandle(scientist.name)} · ${scientist.institution || "Independent"} · ${locationParts}`
    : `${getHandle(scientist.name)} · ${scientist.institution || "Independent"}`;

  modalBio.textContent =
    scientist.bio ||
    "This scientist has not provided a detailed biography yet.";

  modalInterests.replaceChildren();
  const rawInterests = scientist.researchInterests;
  const interests = Array.isArray(rawInterests)
    ? rawInterests
    : rawInterests
      ? [rawInterests]
      : [];

  if (interests.length === 0) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = "No specific research interests listed.";
    modalInterests.append(p);
  } else {
    for (const interest of interests) {
      const badge = document.createElement("button");
      badge.type = "button";
      badge.className = "tag interactive-tag";
      badge.textContent = `#${interest}`;
      badge.addEventListener("click", () => {
        profileModal.close();
        queryInput.value = interest;
        if (topbarQueryInput) topbarQueryInput.value = interest;
        runSearch();
      });
      modalInterests.append(badge);
    }
  }

  modalLinks.replaceChildren();
  const links = [];
  if (scientist.website) {
    links.push({
      icon: SVG_ICONS.globe,
      label: "Professional Website",
      href: scientist.website,
      external: true,
    });
  }
  if (scientist.publicationsLink) {
    links.push({
      icon: SVG_ICONS.fileText,
      label: "Publications & Citations",
      href: scientist.publicationsLink,
      external: true,
    });
  }
  if (scientist.contactMethod) {
    links.push({
      icon: SVG_ICONS.mail,
      label: scientist.contactMethod,
      href: `mailto:${scientist.contactMethod}`,
      external: false,
      email: scientist.contactMethod,
    });
  }

  if (links.length === 0) {
    const noLinks = document.createElement("p");
    noLinks.className = "muted";
    noLinks.textContent = "No public contact information or website published.";
    modalLinks.append(noLinks);
  } else {
    const list = document.createElement("ul");
    list.className = "profile-links-list";
    for (const linkData of links) {
      const li = document.createElement("li");
      li.className = "profile-link-item";

      const a = document.createElement("a");
      a.className = "profile-link-anchor";
      a.href = linkData.href;
      a.innerHTML = linkData.icon;
      const span = document.createElement("span");
      span.textContent = linkData.label;
      a.append(span);
      if (linkData.external) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      li.append(a);

      if (linkData.email) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "copy-email-btn";
        copyBtn.textContent = "Copy";
        copyBtn.addEventListener("click", () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(linkData.email).then(
              () => showToast(`Copied ${linkData.email} to clipboard.`),
              () => showToast("Unable to copy email automatically.", true),
            );
          } else {
            showToast(`Email: ${linkData.email}`);
          }
        });
        li.append(copyBtn);
      }

      list.append(li);
    }
    modalLinks.append(list);
  }

  if (modalFollowBtn) {
    const isFollowing = followingIds.has(scientist.id);
    modalFollowBtn.textContent = isFollowing ? "Following" : "Follow";
    modalFollowBtn.className = `follow-btn${isFollowing ? " following" : ""}`;
  }

  if (modalEditBtn) {
    modalEditBtn.style.display =
      currentRole === "scientist" || currentRole === "admin" ? "inline-flex" : "none";
  }

  profileModal.showModal();
}

function openEditorModal(scientist = null) {
  if (!editorModal) return;
  editorErrors.style.display = "none";
  editorErrors.replaceChildren();

  if (scientist) {
    editorTitle.textContent = `Edit Profile: ${scientist.name}`;
    editorProfileId.value = scientist.id;
    editorName.value = scientist.name || "";
    editorField.value = scientist.researchField || "";
    editorInstitution.value = scientist.institution || "";
    editorCity.value = scientist.city || "";
    editorRegion.value = scientist.region || "";
    editorInterests.value = Array.isArray(scientist.researchInterests)
      ? scientist.researchInterests.join(", ")
      : scientist.researchInterests || "";
    editorBio.value = scientist.bio || "";
    editorWebsite.value = scientist.website || "";
    editorPublications.value = scientist.publicationsLink || "";
    editorEmail.value = scientist.contactMethod || "";
    editorStatus.value = scientist.publicationStatus || "draft";
  } else {
    editorTitle.textContent = "Post Scientist Profile";
    editorForm.reset();
    editorProfileId.value = "";
    editorStatus.value = currentRole === "admin" ? "published" : "draft";
  }

  if (currentRole === "admin") {
    editorStatusContainer.style.display = "block";
  } else {
    editorStatusContainer.style.display = "none";
  }

  editorModal.showModal();
  editorName.focus();
}

async function togglePublicationStatus(scientist) {
  const newStatus =
    scientist.publicationStatus === "published" ? "draft" : "published";

  if (apiAvailable) {
    try {
      const data = await apiRequest(`/api/scientists/${scientist.id}`, {
        method: "PATCH",
        body: JSON.stringify({ publicationStatus: newStatus }),
      });
      if (data.scientist) {
        scientist.publicationStatus = data.scientist.publicationStatus;
      }
    } catch (err) {
      showToast(err.message || "Failed to update publication status.", true);
      return;
    }
  } else {
    scientist.publicationStatus = newStatus;
  }

  showToast(
    `${scientist.name} is now ${newStatus === "published" ? "published" : "a draft"}.`,
    false,
  );
  populateFieldOptions();
  renderStoriesStrip();
  renderRightSidebar();
  updateMetricsAndCounts();
  runSearch();
}

function showEditorErrorList(errors) {
  editorErrors.replaceChildren();
  const ul = document.createElement("ul");
  for (const err of errors) {
    const li = document.createElement("li");
    li.textContent = err;
    ul.append(li);
  }
  editorErrors.append(ul);
  editorErrors.style.display = "block";
}

async function validateAndSaveProfile(event) {
  event.preventDefault();
  const errors = [];

  const nameVal = editorName.value.trim();
  const fieldVal = editorField.value.trim();
  const institutionVal = editorInstitution.value.trim();
  const cityVal = editorCity.value.trim();
  const regionVal = editorRegion.value.trim();
  const interestsVal = editorInterests.value.trim();
  const bioVal = editorBio.value.trim();
  const websiteVal = editorWebsite.value.trim();
  const publicationsVal = editorPublications.value.trim();
  const emailVal = editorEmail.value.trim();

  if (!nameVal) errors.push("Full Name is required.");
  if (!fieldVal) errors.push("Research Field is required.");
  if (!institutionVal) errors.push("Institution is required.");
  if (!cityVal) errors.push("City is required.");
  if (!regionVal) errors.push("State / Region is required.");
  if (!interestsVal) errors.push("At least one research interest is required.");

  const urlPattern = /^https?:\/\/.+/i;
  if (websiteVal && !urlPattern.test(websiteVal)) {
    errors.push("Website URL must begin with http:// or https://");
  }
  if (publicationsVal && !urlPattern.test(publicationsVal)) {
    errors.push("Publications Link must begin with http:// or https://");
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emailVal && !emailPattern.test(emailVal)) {
    errors.push("Contact Email must be a valid email address.");
  }

  if (errors.length > 0) {
    showEditorErrorList(errors);
    return;
  }

  const parsedInterests = interestsVal
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const existingId = editorProfileId.value
    ? Number(editorProfileId.value)
    : null;

  const payload = {
    name: nameVal,
    researchField: fieldVal,
    institution: institutionVal,
    city: cityVal,
    region: regionVal,
    researchInterests: parsedInterests,
    bio: bioVal,
    website: websiteVal || undefined,
    publicationsLink: publicationsVal || undefined,
    contactMethod: emailVal || undefined,
    ...(currentRole === "admin" ? { publicationStatus: editorStatus.value } : {}),
  };

  if (apiAvailable) {
    try {
      if (existingId) {
        const data = await apiRequest(`/api/scientists/${existingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        const idx = profileList.findIndex((s) => s.id === existingId);
        if (idx !== -1 && data.scientist) {
          profileList[idx] = data.scientist;
        }
        showToast(`Updated profile for ${nameVal}.`);
      } else {
        const data = await apiRequest("/api/scientists", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (data.scientist) {
          baseLikesMap.set(data.scientist.id, data.scientist.likesCount || 1);
          profileList.unshift(data.scientist);
          showToast(
            `Posted profile for ${data.scientist.name} (${data.scientist.publicationStatus}).`,
          );
        }
      }
    } catch (err) {
      if (Array.isArray(err.errors) && err.errors.length > 0) {
        showEditorErrorList(err.errors);
      } else {
        showEditorErrorList([err.message || "Unable to save profile."]);
      }
      return;
    }
  } else if (existingId) {
    const existing = profileList.find((s) => s.id === existingId);
    if (existing) {
      Object.assign(existing, payload);
      showToast(`Updated profile for ${existing.name}.`);
    }
  } else {
    const newId = nextProfileId++;
    const newProfile = {
      id: newId,
      ...payload,
      publicationStatus:
        currentRole === "admin" ? editorStatus.value : "draft",
    };
    baseLikesMap.set(newId, 1);
    profileList.unshift(newProfile);
    showToast(
      `Posted profile for ${newProfile.name} (${newProfile.publicationStatus}).`,
    );
  }

  editorModal.close();
  populateFieldOptions();
  renderStoriesStrip();
  renderRightSidebar();
  updateMetricsAndCounts();
  runSearch();
}

function sortProfiles(profiles, sortKey) {
  const sorted = [...profiles];
  switch (sortKey) {
    case "name-desc":
      return sorted.sort((a, b) => b.name.localeCompare(a.name));
    case "institution-asc":
      return sorted.sort((a, b) =>
        (a.institution || "").localeCompare(b.institution || ""),
      );
    case "field-asc":
      return sorted.sort((a, b) =>
        (a.researchField || "").localeCompare(b.researchField || ""),
      );
    case "name-asc":
    default:
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
}

function renderProfiles(profiles) {
  resultsElement.replaceChildren();
  const label = profiles.length === 1 ? "researcher" : "researchers";
  countElement.textContent = `${profiles.length} ${label} in feed`;

  if (profiles.length === 0) {
    const message = document.createElement("div");
    message.className = "empty";

    const iconWrap = document.createElement("div");
    iconWrap.className = "empty-icon";
    iconWrap.innerHTML = SVG_ICONS.searchOff;

    const title = document.createElement("p");
    title.className = "empty-title";
    title.textContent =
      currentFeedTab === "following"
        ? "You aren't following any matching researchers yet"
        : currentFeedTab === "saved"
          ? "No saved profiles match your current filters"
          : "No matching scientist posts found";

    const subtitle = document.createElement("p");
    subtitle.className = "empty-subtitle";
    subtitle.textContent =
      currentFeedTab === "following"
        ? "Follow researchers in the For You feed to build your personalized science stream."
        : "Try clearing filters or switching back to the For You feed.";

    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "secondary";
    resetBtn.textContent = "Back to For You feed";
    resetBtn.addEventListener("click", resetAllFilters);

    message.append(iconWrap, title, subtitle, resetBtn);
    const query = queryInput.value.trim();
    if (query && currentFeedTab === "all") {
      const links = document.createElement("p");
      links.className = "empty-subtitle";
      const google = document.createElement("a");
      google.href = "https://www.google.com/search?" + new URLSearchParams({
        q: query + " research scientists university profiles",
      });
      google.textContent = "Google";
      const scholar = document.createElement("a");
      scholar.href = "https://scholar.google.com/scholar?" + new URLSearchParams({ q: query });
      scholar.textContent = "Google Scholar";
      links.append("Find researchers elsewhere: ", google, " · ", scholar);
      message.append(links);
    }
    resultsElement.append(message);
    return;
  }

  for (const scientist of profiles) {
    const theme = getFieldTheme(scientist.researchField);
    const isDraft = scientist.publicationStatus !== "published";
    const isFollowing = followingIds.has(scientist.id);
    const isLiked = likedIds.has(scientist.id);
    const isSaved = savedIds.has(scientist.id);
    const likeCount = apiAvailable
      ? Number(scientist.likesCount ?? baseLikesMap.get(scientist.id) ?? 10)
      : (baseLikesMap.get(scientist.id) || 10) + (isLiked ? 1 : 0);

    const card = document.createElement("article");
    card.className = `profile-card${currentRole === "admin" && isDraft ? " is-draft" : ""}`;

    // Author Post Header
    const postHeader = document.createElement("div");
    postHeader.className = "post-header";

    const authorWrap = document.createElement("div");
    authorWrap.className = "post-author-wrap";

    const avatarRing = document.createElement("div");
    avatarRing.className = "avatar-ring";
    avatarRing.style.setProperty("--card-ring", theme.ring);

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = getInitials(scientist.name);
    avatar.style.backgroundColor = theme.bg;
    avatar.style.color = theme.text;
    avatarRing.append(avatar);

    const authorMeta = document.createElement("div");
    authorMeta.className = "author-meta";

    const nameRow = document.createElement("div");
    nameRow.className = "author-name-row";

    const nameBtn = document.createElement("button");
    nameBtn.type = "button";
    nameBtn.className = "author-name-btn";
    nameBtn.textContent = scientist.name;
    nameBtn.addEventListener("click", () => openProfileModal(scientist));
    nameRow.append(nameBtn);

    if (!isDraft) {
      const verified = document.createElement("span");
      verified.className = "verified-badge";
      verified.title = "Published Researcher";
      verified.innerHTML = SVG_ICONS.verified;
      nameRow.append(verified);
    }

    const fieldPill = document.createElement("span");
    fieldPill.className = "field-pill";
    fieldPill.textContent = scientist.researchField || "General Science";
    fieldPill.style.backgroundColor = theme.bg;
    fieldPill.style.color = theme.text;
    nameRow.append(fieldPill);

    const subline = document.createElement("div");
    subline.className = "author-subline";
    const handle = document.createElement("span");
    handle.className = "author-handle";
    handle.textContent = getHandle(scientist.name);
    subline.append(handle);

    if (currentRole === "admin") {
      const statusPill = document.createElement("span");
      statusPill.className = `status-pill ${isDraft ? "status-draft" : "status-published"}`;
      statusPill.textContent = isDraft ? "Draft" : "Published";
      subline.append(statusPill);
    }

    authorMeta.append(nameRow, subline);
    authorWrap.append(avatarRing, authorMeta);

    const headerActions = document.createElement("div");
    headerActions.className = "post-header-actions";
    const followBtn = document.createElement("button");
    followBtn.type = "button";
    followBtn.className = `follow-btn${isFollowing ? " following" : ""}`;
    followBtn.textContent = isFollowing ? "Following" : "Follow";
    followBtn.addEventListener("click", () => toggleFollow(scientist));
    headerActions.append(followBtn);

    postHeader.append(authorWrap, headerActions);
    card.append(postHeader);

    // Post Body (Bio)
    if (scientist.bio) {
      const bio = document.createElement("p");
      bio.className = "post-bio";
      bio.textContent = scientist.bio;
      card.append(bio);
    }

    // Embedded Affiliation & Location Card
    const affilCard = document.createElement("div");
    affilCard.className = "affiliation-card";

    const instSpan = document.createElement("span");
    instSpan.className = "affil-item";
    instSpan.innerHTML = SVG_ICONS.building;
    const instText = document.createElement("span");
    instText.textContent = scientist.institution || "Independent";
    instSpan.append(instText);

    const locSpan = document.createElement("span");
    locSpan.className = "affil-item";
    locSpan.innerHTML = SVG_ICONS.pin;
    const locText = document.createElement("span");
    locText.textContent =
      [scientist.city, scientist.region].filter(Boolean).join(", ") || "Location unlisted";
    locSpan.append(locText);

    affilCard.append(instSpan, locSpan);
    card.append(affilCard);

    // Hashtags (Research Interests)
    const rawInterests = scientist.researchInterests;
    const interests = Array.isArray(rawInterests)
      ? rawInterests
      : rawInterests
        ? [rawInterests]
        : [];

    if (interests.length > 0) {
      const tagsContainer = document.createElement("div");
      tagsContainer.className = "tags-container";
      tagsContainer.setAttribute("aria-label", "Research topics");

      for (const interest of interests) {
        const tagButton = document.createElement("button");
        tagButton.type = "button";
        tagButton.className = "tag interactive-tag";
        tagButton.textContent = `#${interest}`;
        tagButton.title = `Filter feed by "${interest}"`;
        tagButton.addEventListener("click", (e) => {
          e.stopPropagation();
          queryInput.value = interest;
          if (topbarQueryInput) topbarQueryInput.value = interest;
          runSearch();
        });
        tagsContainer.append(tagButton);
      }
      card.append(tagsContainer);
    }

    // Social Engagement & Role Actions Bar
    const cardActions = document.createElement("div");
    cardActions.className = "card-actions";

    const engageGroup = document.createElement("div");
    engageGroup.className = "engage-group";

    const likeBtn = document.createElement("button");
    likeBtn.type = "button";
    likeBtn.className = `engage-btn${isLiked ? " liked" : ""}`;
    likeBtn.setAttribute("aria-pressed", isLiked ? "true" : "false");
    likeBtn.innerHTML = SVG_ICONS.heart;
    const likeSpan = document.createElement("span");
    likeSpan.textContent = String(likeCount);
    likeBtn.append(likeSpan);
    likeBtn.title = "Appreciate researcher";
    likeBtn.addEventListener("click", () => toggleLike(scientist));

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = `engage-btn${isSaved ? " saved" : ""}`;
    saveBtn.setAttribute("aria-pressed", isSaved ? "true" : "false");
    saveBtn.innerHTML = SVG_ICONS.bookmark;
    const saveSpan = document.createElement("span");
    saveSpan.textContent = isSaved ? "Saved" : "Save";
    saveBtn.append(saveSpan);
    saveBtn.title = isSaved ? "Remove bookmark" : "Bookmark profile";
    saveBtn.addEventListener("click", () => toggleSave(scientist));

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "view-profile-btn";
    viewButton.textContent = "Full Profile";
    viewButton.addEventListener("click", () => openProfileModal(scientist));

    engageGroup.append(likeBtn, saveBtn, viewButton);
    cardActions.append(engageGroup);

    if (currentRole === "scientist" || currentRole === "admin") {
      const adminGroup = document.createElement("div");
      adminGroup.className = "admin-group";

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "secondary-btn";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", () => openEditorModal(scientist));
      adminGroup.append(editButton);

      if (currentRole === "admin") {
        const isPublished = scientist.publicationStatus === "published";
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = isPublished ? "unpublish-btn" : "publish-btn";
        toggleBtn.textContent = isPublished ? "Unpublish" : "Publish";
        toggleBtn.addEventListener("click", () => togglePublicationStatus(scientist));
        adminGroup.append(toggleBtn);
      }

      cardActions.append(adminGroup);
    }

    card.append(cardActions);
    resultsElement.append(card);
  }
}

function runSearch() {
  syncUrlParams();

  const includeDrafts = currentRole === "admin";

  let filtered = searchScientists(profileList, {
    query: queryInput.value,
    researchField: fieldInput.value,
    location: locationInput ? locationInput.value : "",
    includeDrafts,
  });

  if (currentRole === "admin" && adminStatusFilter !== "all") {
    filtered = filtered.filter((s) =>
      adminStatusFilter === "published"
        ? s.publicationStatus === "published"
        : s.publicationStatus !== "published",
    );
  }

  if (currentFeedTab === "following") {
    filtered = filtered.filter((s) => followingIds.has(s.id));
  } else if (currentFeedTab === "saved") {
    filtered = filtered.filter((s) => savedIds.has(s.id));
  }

  const sortKey = sortInput ? sortInput.value : "name-asc";
  const sorted = sortProfiles(filtered, sortKey);

  renderActiveFilters();
  renderProfiles(sorted);
}

function resetAllFilters() {
  form.reset();
  if (topbarQueryInput) topbarQueryInput.value = "";
  currentFeedTab = "all";
  sideNavItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.feedTab === "all");
  });
  adminStatusFilter = "all";
  adminStatusFilterButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.statusFilter === "all");
  });
  updateQuickChipStates();
  runSearch();
}

// Event Listeners
if (brandReset) {
  brandReset.addEventListener("click", (event) => {
    event.preventDefault();
    resetAllFilters();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch();
});

queryInput.addEventListener("input", () => {
  if (topbarQueryInput) topbarQueryInput.value = queryInput.value;
  runSearch();
});

if (topbarQueryInput) {
  topbarQueryInput.addEventListener("input", () => {
    queryInput.value = topbarQueryInput.value;
    runSearch();
  });
}

if (locationInput) {
  locationInput.addEventListener("input", runSearch);
}

clearButton.addEventListener("click", resetAllFilters);

if (fieldInput) {
  fieldInput.addEventListener("change", () => {
    updateQuickChipStates();
    runSearch();
  });
}

if (sortInput) {
  sortInput.addEventListener("change", runSearch);
}

viewButtons.forEach((btn) => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

sideNavItems.forEach((btn) => {
  btn.addEventListener("click", () => setFeedTab(btn.dataset.feedTab || "all"));
});

adminStatusFilterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    adminStatusFilter = btn.dataset.statusFilter || "all";
    adminStatusFilterButtons.forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    runSearch();
  });
});

rolePills.forEach((pill) => {
  pill.addEventListener("click", () => {
    setRole(pill.dataset.role);
  });
});

if (addProfileBtn) {
  addProfileBtn.addEventListener("click", () => openEditorModal(null));
}

if (composerTrigger) {
  composerTrigger.addEventListener("click", () => openEditorModal(null));
}

if (modalFollowBtn) {
  modalFollowBtn.addEventListener("click", () => {
    if (!activeModalScientist) return;
    toggleFollow(activeModalScientist);
    const isFollowing = followingIds.has(activeModalScientist.id);
    modalFollowBtn.textContent = isFollowing ? "Following" : "Follow";
    modalFollowBtn.className = `follow-btn${isFollowing ? " following" : ""}`;
  });
}

if (modalEditBtn) {
  modalEditBtn.addEventListener("click", () => {
    if (activeModalScientist) {
      const target = activeModalScientist;
      profileModal.close();
      openEditorModal(target);
    }
  });
}

if (modalCloseBtn) {
  modalCloseBtn.addEventListener("click", () => profileModal.close());
}
if (profileModal) {
  profileModal.addEventListener("click", (event) => {
    if (event.target === profileModal) profileModal.close();
  });
}

if (editorCloseBtn) {
  editorCloseBtn.addEventListener("click", () => editorModal.close());
}
if (editorCancelBtn) {
  editorCancelBtn.addEventListener("click", () => editorModal.close());
}
if (editorModal) {
  editorModal.addEventListener("click", (event) => {
    if (event.target === editorModal) editorModal.close();
  });
}

if (editorForm) {
  editorForm.addEventListener("submit", validateAndSaveProfile);
}

// Initialization
async function initApp() {
  populateFieldOptions();
  loadUrlParams();
  updateQuickChipStates();
  renderStoriesStrip();
  renderRightSidebar();
  updateMetricsAndCounts();
  runSearch();

  if (window.location.protocol.startsWith("http")) {
    try {
      await apiRequest("/api/health");
      apiAvailable = true;
      updateApiStatusBadge(true);
      await syncProfilesFromApi();
    } catch {
      apiAvailable = false;
      updateApiStatusBadge(false);
    }
  } else {
    updateApiStatusBadge(false);
  }
}

initApp();

const { createInterface } = require("node:readline/promises");
const { createDatabase, createScientist } = require("./src/db");

async function main() {
  const orcid = (process.argv[2] || "").toUpperCase();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcid)) {
    throw new Error("Usage: node import-profile.js <ORCID iD>");
  }
  const source = "https://orcid.org/" + orcid;
  const headers = { Accept: "application/json" };
  if (process.env.ORCID_ACCESS_TOKEN) {
    headers.Authorization = "Bearer " + process.env.ORCID_ACCESS_TOKEN;
  }
  const response = await fetch("https://pub.orcid.org/v3.0/" + orcid + "/person", {
    headers,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("ORCID returned HTTP " + response.status);

  const person = await response.json();
  const name = [person.name?.["given-names"]?.value, person.name?.["family-name"]?.value]
    .filter(Boolean).join(" ");
  if (!name) throw new Error("This record has no public name.");
  const profile = {
    name,
    researchInterests: (person.keywords?.keyword || [])
      .flatMap(({ content }) => String(content || "").split(","))
      .map((keyword) => keyword.trim()).filter(Boolean),
    website: source,
    researchField: "Unspecified",
    institution: "Unspecified",
    city: "Unspecified",
    region: "Unspecified",
    publicationStatus: "published",
  };
  if (!profile.researchInterests.length) {
    throw new Error("This ORCID record has no public research keywords.");
  }
  console.log(JSON.stringify(profile, null, 2));
  const input = createInterface({ input: process.stdin, output: process.stdout });
  let answer;
  try {
    answer = await input.question("Save and publish this profile locally? [y/N] ");
  } finally {
    input.close();
  }
  if (answer.trim().toLowerCase() !== "y") return;

  const db = createDatabase();
  try {
    if (db.prepare("SELECT id FROM scientists WHERE website = ?").get(source)) {
      console.log("This ORCID profile is already saved.");
      return;
    }
    const result = createScientist(db, profile, "admin");
    if (result.errors) throw new Error(result.errors.join(" "));
  } finally {
    db.close();
  }
  console.log("Saved. Search for " + name + " in Meet a Scientist.");
}

main().catch((error) => {
  console.error(error.cause?.message || error.message);
  process.exitCode = 1;
});

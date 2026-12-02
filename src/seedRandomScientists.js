const { createDatabase, createScientist, listScientists } = require("./db");

const FIRST_NAMES = [
  "Aria", "Benjamin", "Camila", "Daniel", "Eleanor",
  "Farid", "Gabriela", "Hassan", "Isabella", "Julian",
  "Kendra", "Leonardo", "Miriam", "Nolan", "Ophelia",
  "Priya", "Quentin", "Rafael", "Sonia", "Tristan",
  "Uma", "Victor", "Wendy", "Xavier", "Yara",
  "Zane", "Nadia", "Owen", "Selena", "Caleb",
  "Leila", "Mateo", "Hannah", "Devon", "Ananya",
  "Gavin", "Zoe", "Kieran", "Mei", "Samira",
  "Lucas", "Tessa", "Arjun", "Claire", "Darius",
  "Naomi", "Ezra", "Simone", "Henrik", "Maya",
];

const LAST_NAMES = [
  "Alvarez", "Brooks", "Castillo", "Desai", "Edwards",
  "Fernandez", "Gallagher", "Huang", "Iglesias", "Jacobs",
  "Kapoor", "Lindqvist", "Mendoza", "Nakamura", "Osei",
  "Park", "Qureshi", "Reynolds", "Sato", "Thompson",
  "Ullah", "Vasquez", "Washington", "Xu", "Yilmaz",
  "Zimmerman", "Bhattacharya", "Coleman", "Delgado", "Ekwueme",
  "Fletcher", "Goldstein", "Haddad", "Ivanov", "Kowalski",
  "Lam", "Moreau", "Navarro", "Ortega", "Petrov",
  "Rahman", "Silva", "Takahashi", "Uchida", "Vance",
  "Whitaker", "Yang", "Zaidi", "Novak", "Solis",
];

const INSTITUTIONS = [
  { name: "University of North Texas", city: "Denton", region: "Texas", domain: "unt.edu" },
  { name: "University of Texas at Austin", city: "Austin", region: "Texas", domain: "utexas.edu" },
  { name: "Texas A&M University", city: "College Station", region: "Texas", domain: "tamu.edu" },
  { name: "Rice University", city: "Houston", region: "Texas", domain: "rice.edu" },
  { name: "University of Texas at Dallas", city: "Richardson", region: "Texas", domain: "utdallas.edu" },
  { name: "Georgia Institute of Technology", city: "Atlanta", region: "Georgia", domain: "gatech.edu" },
  { name: "University of Washington", city: "Seattle", region: "Washington", domain: "uw.edu" },
  { name: "University of Michigan", city: "Ann Arbor", region: "Michigan", domain: "umich.edu" },
  { name: "University of California, San Diego", city: "La Jolla", region: "California", domain: "ucsd.edu" },
  { name: "University of Colorado Boulder", city: "Boulder", region: "Colorado", domain: "colorado.edu" },
  { name: "Johns Hopkins University", city: "Baltimore", region: "Maryland", domain: "jhu.edu" },
  { name: "Massachusetts Institute of Technology", city: "Cambridge", region: "Massachusetts", domain: "mit.edu" },
];

const FIELD_CATALOG = [
  {
    field: "Computer Science",
    interests: [
      ["Distributed systems", "Fault-tolerant computing", "Cloud architecture"],
      ["Cybersecurity", "Zero-trust networks", "Applied cryptography"],
      ["Natural language processing", "Information retrieval", "Explainable AI"],
      ["Computer vision", "3D reconstruction", "Augmented reality"],
      ["Programming languages", "Formal verification", "Compiler optimization"],
    ],
    bioTemplate: (topics) =>
      `Researches ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()}, developing reliable software methods and real-world prototypes with interdisciplinary lab teams.`,
  },
  {
    field: "Data Science",
    interests: [
      ["Statistical learning", "Causal inference", "Time-series forecasting"],
      ["Graph neural networks", "Knowledge graphs", "Recommender systems"],
      ["Urban informatics", "Spatial analytics", "Open civic data"],
      ["Clinical data mining", "Predictive modeling", "Algorithmic fairness"],
    ],
    bioTemplate: (topics) =>
      `Builds scalable analytical models for ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} to turn complex observational datasets into transparent decisions.`,
  },
  {
    field: "Health Science",
    interests: [
      ["Infectious disease epidemiology", "Global health", "Vaccine equity"],
      ["Digital health interventions", "Telemedicine", "Chronic care management"],
      ["Environmental toxicology", "Maternal health", "Community wellness"],
      ["Biostatistics", "Health policy", "Preventive screening"],
    ],
    bioTemplate: (topics) =>
      `Leads community-engaged studies in ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} to improve preventative care and clinical outcomes.`,
  },
  {
    field: "Environmental Science",
    interests: [
      ["Watershed hydrology", "Climate adaptation", "Soil carbon sequestration"],
      ["Air quality sensors", "Urban heat islands", "Green infrastructure"],
      ["Wetland restoration", "Biodiversity conservation", "GIS mapping"],
      ["Sustainable agriculture", "Drought resilience", "Water reuse"],
    ],
    bioTemplate: (topics) =>
      `Studies ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} through field sensor deployments and regional ecological modeling.`,
  },
  {
    field: "Neuroscience",
    interests: [
      ["Cognitive neuroimaging", "Memory consolidation", "Sleep architecture"],
      ["Brain-computer interfaces", "Motor cortex decoding", "Neuroprosthetics"],
      ["Sensory processing", "Neural circuits", "Auditory perception"],
    ],
    bioTemplate: (topics) =>
      `Investigates ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} using high-density electrophysiology and behavioral experiments.`,
  },
  {
    field: "Astrophysics",
    interests: [
      ["Exoplanet atmospheres", "Transit spectroscopy", "Habitable worlds"],
      ["Gravitational waves", "Neutron star mergers", "Multi-messenger astronomy"],
      ["Star formation", "Interstellar medium", "Radio interferometry"],
    ],
    bioTemplate: (topics) =>
      `Analyzes telescope observations of ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} to probe the evolution of planetary systems and galaxies.`,
  },
  {
    field: "Chemistry",
    interests: [
      ["Organic synthesis", "Green catalysis", "Medicinal chemistry"],
      ["Polymer science", "Biodegradable plastics", "Surface coatings"],
      ["Electrochemistry", "Hydrogen fuel cells", "Carbon capture"],
    ],
    bioTemplate: (topics) =>
      `Designs molecular pathways for ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} aimed at cleaner industrial and energy technologies.`,
  },
  {
    field: "Marine Biology",
    interests: [
      ["Deep-sea ecology", "Bioluminescence", "Hydrothermal vents"],
      ["Coastal fisheries", "Estuary restoration", "Seagrass genetics"],
      ["Marine mammal acoustics", "Ocean conservation", "Bioacoustics"],
    ],
    bioTemplate: (topics) =>
      `Conducts coastal and open-ocean fieldwork on ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} to support marine ecosystem stewardship.`,
  },
  {
    field: "Robotics",
    interests: [
      ["Soft robotics", "Bio-inspired actuation", "Wearable exoskeletons"],
      ["Field robotics", "SLAM navigation", "Underwater autonomy"],
      ["Human-robot collaboration", "Tactile sensing", "Dexterous manipulation"],
    ],
    bioTemplate: (topics) =>
      `Engineers hardware and control systems for ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} in unstructured environments.`,
  },
  {
    field: "Engineering",
    interests: [
      ["Microgrid resilience", "Smart grid control", "Power electronics"],
      ["Biomedical microfluidics", "Lab-on-a-chip", "Point-of-care diagnostics"],
      ["Additive manufacturing", "Composite materials", "Structural health monitoring"],
    ],
    bioTemplate: (topics) =>
      `Develops applied systems in ${topics[0].toLowerCase()} and ${topics[1].toLowerCase()} bridging laboratory prototypes and field deployment.`,
  },
];

function createRandomGenerator(seed = 20261201) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function build50Scientists() {
  const rand = createRandomGenerator();
  const fieldWeights = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7, 8, 9];
  const records = [];

  for (let i = 0; i < 50; i++) {
    const first = FIRST_NAMES[i];
    const last = LAST_NAMES[i];
    const inst = INSTITUTIONS[Math.floor(rand() * INSTITUTIONS.length)];
    const fieldIdx = fieldWeights[Math.floor(rand() * fieldWeights.length)];
    const fieldEntry = FIELD_CATALOG[fieldIdx];
    const topicGroup =
      fieldEntry.interests[
        Math.floor(rand() * fieldEntry.interests.length)
      ];

    const slug = `${first}${last}`.toLowerCase().replace(/[^a-z0-9]/g, "");
    const emailSlug = `${first}.${last}`.toLowerCase().replace(/[^a-z0-9.]/g, "");

    records.push({
      name: `Dr. ${first} ${last}`,
      researchInterests: [...topicGroup],
      institution: inst.name,
      researchField: fieldEntry.field,
      city: inst.city,
      region: inst.region,
      publicationStatus: "published",
      bio: fieldEntry.bioTemplate(topicGroup),
      website: `https://example.${inst.domain}/~${slug}`,
      publicationsLink: `https://scholar.example.com/citations?user=${slug}`,
      contactMethod: `${emailSlug}@${inst.domain}`,
    });
  }

  return records;
}

function seed50IntoDatabase() {
  const db = createDatabase();
  const existing = listScientists(db, { includeDrafts: true });
  const existingNames = new Set(existing.map((s) => s.name));

  const batch = build50Scientists();
  let inserted = 0;

  for (const profile of batch) {
    if (existingNames.has(profile.name)) continue;
    const res = createScientist(db, profile, "admin");
    if (res.scientist) {
      inserted++;
    }
  }

  const total = listScientists(db, { includeDrafts: true });
  const published = listScientists(db, { includeDrafts: false });
  db.close();

  console.log(`Inserted ${inserted} new random scientist profiles into SQLite.`);
  console.log(`Database totals: ${total.length} total (${published.length} published, ${total.length - published.length} drafts).`);
}

if (require.main === module) {
  seed50IntoDatabase();
}

module.exports = { build50Scientists, seed50IntoDatabase };

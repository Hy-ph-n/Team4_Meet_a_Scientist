# Meet a Scientist

Meet a Scientist is a Team 4 capstone project for helping visitors discover scientists by name, research interest, field, institution, or location. It utilizes databse API for semi-permanent storage of user information and has a UI modified for usability and accessibility.

## Sprint 2 prototype

The current prototype includes:

- a reusable scientist search and filter function;
- published-profile filtering so draft profiles are not shown publicly;
- sample scientist profile data;
- a small browser demo for trying the search feature; and
- automated tests for normal, combined, empty-result, and invalid-input cases.

## Run the browser demo

### Import a public ORCID profile

Use Node.js 24. Run these from the repository folder to keep your imports
in an untracked local database:

```sh
export SCIENTISTS_DB_PATH="$PWD/data/local-scientists.db"
node import-profile.js 0000-0002-8298-1097
node src/server.js
```

Confirm the public profile at the prompt. Open `http://localhost:3000`
and search for the researcher's name or specialty. The profile details link
back to ORCID. A topic with no matching profiles in the For You feed
offers Google and Google Scholar links.

Open `demo/index.html` in a web browser. Enter a search term, select a research field, or specify a location, then choose **Search**. Click on any research interest tag to quickly filter by that topic, or choose **View Profile** to open the profile details dialog with biography, research interests, and published contact links. Choose **Clear** to restore all published profiles.

## Run the automated tests

The tests use Node's built-in test runner and require Node.js 18 or newer.

```text
node --test
```

## Repository structure

```text
demo/                  Browser demonstration
src/scientists.js      Sample profile data
src/searchScientists.js Search and filter logic
tests/                 Automated tests
CHANGELOG.md            Sprint change record
```

## Team

- David Bowen
- Olaniyi Oladipo
- Rual Ting
- Dylan Liles

# Releases

A release is the whole project under one number: Shelly script and card, tested together.

## Publishing

[Actions > release](https://github.com/nos86/caravantic-grid/actions/workflows/release.yml) > **Run workflow**. Without **Publish** it only shows the next version and its notes; with it, it also runs the tests, creates the tag and publishes the files. Merging to `main` publishes nothing.

## Version

Computed from the titles of the commits on `main` since the last tag:

| Title | Next version |
|---|---|
| `fix:`, `perf:`, `revert:` | patch: 0.1.0 > 0.1.1 |
| `feat:` | minor: 0.1.1 > 0.2.0 |
| any type with `!`, or `BREAKING CHANGE:` in the message | minor while the version is 0.x |
| `docs:`, `ci:`, `chore:`, `refactor:` and similar | no release on their own |

The first version is 0.1.0. 1.0.0 is never computed: it needs a tag made by hand. Every pull request is checked for a valid title.

## Files

| File | What it does |
|---|---|
| `version.mjs` | version, notes and title check |
| `build.sh` | builds the files into `dist/`, which git ignores |
| `terser.sh` | the minifier, with its version |
| `test.mjs` | tests of `version.mjs` |

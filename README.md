# juasoh

An original, interactive terminal profile card for Joshua Asoh. Start it without installing:

```sh
npx juasoh
```

In an interactive terminal, look through my projects and case studies, open a link, copy the public email address, export a vCard, or display a QR code for the portfolio. When run in a non-interactive environment, the CLI prints the profile card without prompting.

## Options

```text
npx juasoh --help
npx juasoh --version
npx juasoh --projects
npx juasoh --work
npx juasoh --qr
npx juasoh --vcard
npx juasoh --vcard=contact.vcf
npx juasoh --no-color
```

The vCard export does not overwrite an existing file. Clipboard copying uses the native clipboard utility available on Windows, macOS, or Linux.

## Development

Requires Node.js 18 or later.

```sh
npm install
npm test
npm pack --dry-run
```

## Keeping it up to date

The projects, case studies and links come from [juasoh.com](https://juasoh.com)'s own data, so nothing is typed twice. When the website changes, copy the changes over (needs Node.js 22.18 or later):

```sh
npm run sync             # update src/site.json from the website repo's main branch
npm run sync -- --check  # only say whether it's out of date
```

Don't edit `src/site.json` by hand; the next sync would undo it. The [update-npm-package skill](https://github.com/ctmadejosh/ai-tools/blob/master/skills/update-npm-package/SKILL.md) has the full steps.

## Versioning and releases

This package follows Semantic Versioning: a **patch** for fixes and refreshed content, a **minor** for new features, and a **major** for breaking changes.

1. In a branch, run `npm version patch --no-git-tag-version` (or `minor`, or `major`) and add an entry to `CHANGELOG.md`.
2. Open a pull request. **Merging it publishes it:** GitHub Actions tests it on Node.js 18, 20 and 22, then publishes the version if npm doesn't have it yet.

### One-time setup

npm has to trust this repository before it accepts a release from it. On npmjs.com, open the `juasoh` package's settings, find **Trusted Publisher**, choose **GitHub Actions**, and enter:

| Field | Value |
|---|---|
| Organization or user | `ctmadejosh` |
| Repository | `juasoh` |
| Workflow filename | `release.yml` |
| Environment name | leave empty |
| Allowed actions | tick `npm publish` |

The first release has to go out within two days, or npm drops the setup. No npm token is stored anywhere.

# Chrome Web Store Notes

This repo can produce a store upload ZIP with:

```bash
npm run package
```

Output:

- `releases/applypilot-chrome-extension.zip`

You can also generate a starter screenshot set with:

```bash
npm run store:screenshots
```

Output:

- `releases/screenshots/01-options-overview.png`
- `releases/screenshots/02-options-resume-import.png`
- `releases/screenshots/03-popup-manual-fallback.png`
- `releases/screenshots/04-basic-form-before-fill.png`
- `releases/screenshots/05-basic-form-after-fill.png`

## Before submitting

Make sure you have:

- a Chrome Web Store developer account
- a store listing name and short description
- screenshots of:
  - popup review screen
  - options/profile editor
  - a real fixture or application-page scan result
- support contact email
- legal URLs that cover both the extension and the ProfOS site
- a privacy policy URL or uploaded policy text
- support contact email

## Permissions

Current extension permissions are intentionally small:

- `storage`
- `activeTab`
- `scripting`

No broad host permissions are required for the core workflow.

## Store description guidance

Recommended positioning:

- candidate-owned
- review-first
- local-first
- does not auto-submit
- sensitive fields off by default

## Known review-sensitive points

Make sure the listing clearly states:

- the extension never auto-submits applications
- profile data stays local by default
- demographic and legal fields are not filled by default
- file uploads remain manual

## Good screenshot set

Suggested first upload set:

1. Popup after scan with risk-grouped matches
2. Options page showing structured profile editing
3. Fixture/application page before fill
4. Fixture/application page after approved fill
5. Resume import view

## Publishing reality

Packaging is automated here, but actual Chrome Web Store publication still depends on:

- your developer account
- listing metadata
- policy acceptance
- Google review

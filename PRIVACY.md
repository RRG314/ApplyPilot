# ApplyPilot Privacy

ApplyPilot is built as a local-first browser extension.

## What ApplyPilot stores

ApplyPilot stores the following in `chrome.storage.local`:

- candidate profile data
- local autofill settings
- host-specific mapping corrections

This storage lives in the user’s Chrome profile on their device.

## What ApplyPilot does not do by default

- It does not upload your profile to a server.
- It does not enable analytics.
- It does not auto-submit job applications.
- It does not fill sensitive demographic, salary, legal, or reference fields by default.
- It does not scrape unrelated page content.

## Sensitive fields

Sensitive fields are optional and include:

- veteran status
- disability status
- gender
- race or ethnicity
- pronouns

These fields are:

- blank by default
- not auto-selected in review
- only filled when the user has enabled the category and approves the field

## Resume import

Resume files are parsed locally in the extension. Core import does not require sending the file to any external service.

Current local formats:

- PDF with text layer
- DOCX
- TXT
- Markdown
- HTML
- RTF
- ApplyPilot JSON

## Site correction memory

When a user corrects a field mapping, ApplyPilot can store:

- site host
- normalized field label
- selected profile path
- timestamp

This improves future mapping on that site without sending page data anywhere.

## User control

Users can:

- review every fill suggestion
- edit suggested values
- disable sensitive categories
- export profile JSON
- clear all stored data

## Security notes

ApplyPilot relies on the security of the local Chrome profile and device.

It is private-first, but it is not an encrypted secrets vault. Users handling especially sensitive data should also use device security, browser profile security, and good account hygiene.

## Support

Privacy and support contact: [sreid1118@gmail.com](mailto:sreid1118@gmail.com)

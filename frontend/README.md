# Prelegal frontend

A prototype that creates a Mutual NDA (KAN-3). Fill in a form, see the agreement
update live, and download it as a PDF. Everything runs in the browser: nothing is
sent to a server or saved.

## Commands

Requires Node.js 22.6 or later.

```console
npm install
npm run dev        # http://localhost:3000
npm test
npm run typecheck
npm run build
```

## How it works

- `app/page.tsx` reads `../templates/Mutual-NDA.md` at build time.
- `lib/form.ts` holds the form's fields and validation.
- `lib/document.ts` turns the form and the template into a list of blocks.
- `components/NdaPreview.tsx` and `lib/pdf.ts` both render those blocks, so the
  preview and the PDF always have the same content.

## Limitations

- The PDF uses a built-in font that only supports Latin characters. The form shows
  an error for anything else.
- The cover page wording is in `lib/document.ts`. It is adapted from Common Paper's
  cover page, which cites Version 1.0 of the standard terms, to cite Version 1.1,
  the version in `templates/`.

The agreement is by [Common Paper](https://commonpaper.com), used under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

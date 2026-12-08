# Contributing to Showflow

Thanks for helping! Bug reports, ideas, translations and code are all welcome.

## Getting started

```bash
npm install
npm run dev        # live reload
npm run typecheck  # before you open a pull request
```

**Adding a feature that shows something** (Bible verses, a countdown, a logo
…)? Write it as a module: see [docs/MODULES.md](docs/MODULES.md). Start by
copying `src/modules/announcement/`.

Keep pull requests small and about one thing. Describe what you changed and
how you tested it (which OS, one screen or two).

## Ground rules

- **Only your own work, or work under an open licence.** Do not copy code,
  icons, images, sounds, themes or file formats' internals from ProPresenter or
  any other closed-source software, and do not decompile it. Describe the
  feature you want and build it from scratch.
- **No copyrighted songs in the repository.** Many worship songs are under
  copyright (that is what CCLI licences are for). Use public-domain hymns or
  text you wrote yourself in examples and tests.
- **Media and fonts** you add must have a licence that allows redistribution;
  say which in your pull request.
- **Lyrics format**: keep it compatible with
  [propresenter-lyrics](https://github.com/LilySnow/propresenter-lyrics). If
  you change how `src/lib/layout.ts` reads lyrics, change it there too (or open
  an issue), so the same files keep giving the same slides.

## Sign your commits (DCO)

By contributing you agree that your contribution is licensed under the
project's licence (Apache 2.0), and you confirm the
[Developer Certificate of Origin](https://developercertificate.org/): that you
wrote it, or otherwise have the right to submit it. Show this by signing off
each commit:

```bash
git commit -s -m "Add a logo layer"
```

which adds a `Signed-off-by: Your Name <you@example.com>` line.

## Code style

TypeScript, React function components, plain CSS in `src/styles.css`. Comments
say *why*, not *what*. User-facing text: short, plain English.

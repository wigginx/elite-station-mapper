# E:D MarketID Explorer: building, testing and deploying

The app looks for spatial patterns in Elite Dangerous station Market IDs. It is a single HTML page with
no server side and no external requests: station dumps are read in the browser and never uploaded.

All commands run from the repository root. Node.js 20 or newer (CI uses 24).

    npm ci                 install the test dependency (jsdom); needed only for tests
    npm run build          build dist/
    npm test               build, then run the behaviour tests
    node tests/bench.js    load-time benchmark
    node build.js --out docs        build into another folder (only the three site files are overwritten)
    node build.js --no-index        leave out the redirecting index.html

## What the build produces
    dist/EDME.html     the whole app
    dist/index.html    redirects the site root to EDME.html, keeping shared #v= links
    dist/.nojekyll     tells GitHub Pages to publish the files unchanged

## Deploying to GitHub Pages
Either of these:

1. **GitHub Actions (recommended).** Commit the project including `.github/workflows/pages.yml`, then set
   Settings > Pages > Source to "GitHub Actions". Each push to `main` tests, builds and publishes `dist/`.
2. **Publish a committed folder.** Run `node build.js --out docs`, commit `docs/`, and set Pages to deploy
   from the `main` branch, `/docs` folder. Delete the workflow file if you use this.

## Layout
    build.js               builds the site
    src/template.html      the page markup (edit controls here)
    src/styles.css         all styles
    src/help.html          the Help dialog text
    src/js/00-util.js      small helpers
    src/js/10-state.js     the loaded data and the shown set
    src/js/20-source.js    reads .json/.csv, gzip and zip as a text stream, with progress
    src/js/30-records.js   source record -> station record
    src/js/40-merge.js     identity and merging across sources
    src/js/50-parse.js     EDSM / Spansh / CSV parsing
    src/js/60-persist.js   saved-dataset format, zip and gzip
    src/js/65-colors.js    colour scales and the point rasteriser
    src/js/70-fields.js    field types, aliases, derived and allocation fields, id64 decoding
    src/js/71-filters.js   which stations are shown
    src/js/72-view3d.js    3D view, camera and grids
    src/js/73-selection.js hover, click, selection and details box
    src/js/74-plots.js     the three lower plots
    src/js/75-polar.js     polar view
    src/js/76-analysis.js  bit tools, derived-field definitions and block table
    src/js/77-patternscan.js  automatic search for Market ID relationships
    src/js/78-share.js     view codes: capture, encode, apply
    src/js/79-layout.js    resizable and collapsible left panel
    src/js/80-wiring.js    finds elements and binds events (no markup is created here)
    src/js/90-load-ui.js   Load / Save buttons, progress, merge details
    assets/                optional built-in galaxy image (see assets/README.txt)
    tests/                 behaviour tests; run one group with: node tests/run.js <part of a test name>

Modules are concatenated in filename order into one script, so they share one global scope.
The build fails on a syntax error or a duplicate top-level declaration.

## Adding a control
1. Put the element in src/template.html (with a title= tooltip).
2. Bind it in src/js/80-wiring.js, calling a named function from the owning module.
3. Describe it in src/help.html.
4. If it affects the view, add its id to the lists in src/js/78-share.js so view codes carry it.
5. Add a case to tests/ and run `npm test`.

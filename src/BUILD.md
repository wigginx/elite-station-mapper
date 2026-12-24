# FSP ID Explorer

A single-page tool for looking for spatial patterns in Elite Dangerous station Market IDs / FSP IDs.
The app is one HTML file, built from the sources here.

    node build.js          -> dist/FSP-ID_Explorer.html (deploy this file)
    npm install            (once; installs jsdom, only needed for tests)
    node tests/run.js      -> behaviour tests against the built file
    node tests/bench.js [older-build.html]   -> load-time comparison

## Layout
    src/template.html      the page markup (everything you see; edit controls here)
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
    src/js/70-fields.js    field types, aliases, derived fields
    src/js/71-filters.js   which stations are shown
    src/js/72-view3d.js    3D view, camera and grids
    src/js/73-selection.js hover, click, selection and details box
    src/js/74-plots.js     the three lower plots
    src/js/75-polar.js     polar view
    src/js/76-analysis.js  bit tools, derived-field definitions and block table
    src/js/77-patternscan.js  automatic search for Market ID relationships
    src/js/78-share.js     view codes: capture, encode, apply
    src/js/80-wiring.js    finds elements and binds events (no markup is created here)
    src/js/90-load-ui.js   Load / Save buttons, progress, merge details
    assets/                optional built-in galaxy image (see assets/README.txt)

Modules are concatenated in filename order into one script, so they share one global scope.
The build fails on a syntax error or a duplicate top-level declaration.

## Adding a control
1. Put the element in src/template.html (with a title= tooltip).
2. Bind it in src/js/80-wiring.js, calling a named function from the owning module.
3. Describe it in src/help.html.
4. Add a case to tests/ and run `node tests/run.js`.

# Design: catalog UI

- `web/src/api`: a small typed client (`getTop`, `getCategories`, `getCategoryLenses`, `search`, `report`, `importLens`) that talks only to the routes in docs/CONTRACT.md and returns `{ok, data} | {ok:false, error}`; it caches the last good catalog for the API-down case.
- Screens: start (camera button), main (preview + lens grid + search + category chips + capture).
- States per data view: loading, empty, error, ready.
- Tokens: bg #12101F, surface #1E1A33, accent #8A4DFF, highlight #FF8A1F, text #F4F1FF. Inter or system sans, two weights.
- Reduced motion preference maps to `engine.setStill(true)`.

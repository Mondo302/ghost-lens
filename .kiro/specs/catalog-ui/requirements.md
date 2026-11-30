# Requirements: catalog UI (web/src/ui, web/src/api)

Stories: U2, U3, U8. Test plan rows: Catalog, Judge path.

1. WHEN the app loads, THE SYSTEM SHALL fetch the catalog from `VITE_API_URL` and show a lens grid with thumbnails and names.
2. WHEN the user picks a lens, THE SYSTEM SHALL load its pack and apply it to the live preview, marking it as selected.
3. WHEN the user types a search, THE SYSTEM SHALL call the search route and show the results; WHEN there are none, THE SYSTEM SHALL say so and offer to clear the search.
4. WHEN the user picks a category, THE SYSTEM SHALL show only that category's lenses.
5. WHEN the API is unreachable, THE SYSTEM SHALL show the built-in lenses from the last good response or the bundled list, with a short notice.
6. WHILE the catalog is loading, THE SYSTEM SHALL show a loading state, never an empty grid.
7. WHERE top or scheduled lenses exist, THE SYSTEM SHALL show them on the home screen (U8).
8. THE SYSTEM SHALL be keyboard operable, with visible focus and text contrast of at least 4.5:1 (design tokens in docs/CONTRACT.md).
9. A judge on a fresh profile SHALL reach a working lens in under 30 seconds from the demo URL.

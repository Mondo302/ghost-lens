# Tasks: lens engine

- [ ] 1. Camera wrapper with typed failure reasons (allow, deny, no camera, busy) _R1_
- [ ] 2. `validateLensPack` with unit tests and fast-check property tests _R3_
- [ ] 3. Landmarks-to-anchor math as pure functions, property-tested _R2.2_
- [ ] 4. FaceLandmarker load, status events, face lost and found _R2.1, R2.3_
- [ ] 5. Render loop: mirrored preview, tint, sprites with roll, filters _R2.2_
- [ ] 6. Triggers: mouthOpen, blink; show, hide, pulse; `setStill` _R2.4, R2.5_
- [ ] 7. `lens-error` path keeps the camera running _R2.6_
- [ ] 8. Test every built-in `lenses/*/lens.json` through the validator (used by the lens hook) _R2.7, R3_
- [ ] 9. Snapshot PNG and clip recording, un-mirrored _R4_
- [ ] 10. Measure fps on desktop Chrome and record the result _NFR_

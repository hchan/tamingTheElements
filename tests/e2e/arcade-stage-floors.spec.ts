import { CASES, registerFloorCases } from './support/arcade-stage-floors';

// Arcade tile floors, fire and water (the earth and air halves are in arcade-stage-floors-rest.spec.ts; split for the 4-worker tail). Setup: support/arcade-stage-floors.ts.
registerFloorCases(CASES.slice(0, 2));

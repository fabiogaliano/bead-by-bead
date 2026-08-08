/**
 * Short random ids. Shared by the strand store and the project store so a bead
 * instance and a saved version can never be told apart by the shape of their id.
 */
export const generateId = () => Math.random().toString(36).slice(2, 11);

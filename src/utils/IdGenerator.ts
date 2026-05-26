/**
 * Single entry-point for generating unique IDs. Wraps `crypto.randomUUID()`.
 * Tests can stub via `vi.spyOn(IdGenerator, 'newId').mockReturnValue(...)`.
 */
export const IdGenerator = {
  newId(): string {
    return crypto.randomUUID();
  },
};

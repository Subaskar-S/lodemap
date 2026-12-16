/** One short paragraph that explains how to read the authority map. Shown next to every map. */
export function MapReadingNote() {
  return (
    <p className="text-muted-foreground max-w-[72ch] text-sm">
      How to read it: the circle in the centre is the address you scanned. Each marker is one
      authority that controls it. Markers closer to the centre are higher risk, and the shape says
      the same (triangle high, diamond elevated, square low).
    </p>
  );
}

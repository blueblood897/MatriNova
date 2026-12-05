/**
 * Lightweight, CSS-only ambient background layered behind the app shell.
 * Renders three slow-drifting, low-opacity radial-gradient orbs in sage green,
 * dusty rose, and muted blue that pause into a static mesh under reduced motion.
 */
export function AmbientBackground() {
  return (
    <div className="ambient-background" aria-hidden="true">
      <div className="ambient-orb ambient-orb-sage" />
      <div className="ambient-orb ambient-orb-rose" />
      <div className="ambient-orb ambient-orb-blue" />
    </div>
  );
}

import { Component, lazy, Suspense, type ReactNode } from 'react';
import { TrophyArt } from './TrophyArt.tsx';

// three.js is big: the 3D trophy loads apart, only where there is a champion.
const TrophyScene = lazy(() => import('../knockout/TrophyScene.tsx'));

/**
 * Shows `fallback` in place of its children once they fail: the device has no WebGL (the scene
 * throws in its effect) or three.js couldn't be downloaded.
 */
class TrophyBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * The champion's trophy on the public pages: the 3D one (it turns, and can be dragged), and the
 * flat drawing of the same size while it loads or if it can't be drawn, so nothing jumps.
 */
export function PortalTrophy({ className = '' }: { className?: string }) {
  const fallback = <TrophyArt className={className} />;
  return (
    <TrophyBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <TrophyScene className={className} />
      </Suspense>
    </TrophyBoundary>
  );
}

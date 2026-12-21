import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { OverlayScoreboard } from '../../features/live/OverlayScoreboard.tsx';
import { fullDesign } from '../../features/live/overlayDesign.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';

// The broadcast overlay of a table (an OBS browser source, 1920×1080 or any 16:9 size): the
// live scoreboard over the video, drawn with the tournament's design (where, how big, its
// colours, what it shows: «Diseño del overlay» in the broadcast; a new one shows at once). See-
// through around it; sized by the source's width (index.css, html.overlay-page). Nothing shows
// while the table has no match.

export function OverlayPage() {
  const { code = '' } = useParams();
  const live = useLiveBoard(code);

  // See-through page, sized by the source's width (only while the overlay is open).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('overlay-page');
    return () => {
      root.classList.remove('overlay-page');
    };
  }, []);

  useEffect(() => {
    document.title = live.board ? `Marcador · Mesa ${String(live.board.table)}` : 'Marcador';
  }, [live.board]);

  if (live.status !== 'live' || !live.board.current) return null;
  return <OverlayScoreboard match={live.board.current} design={fullDesign(live.board.overlay)} />;
}

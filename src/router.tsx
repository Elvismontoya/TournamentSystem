import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { Loader } from './components/ui/Loader.tsx';
import { AppLayout } from './layouts/AppLayout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';

// The home page comes with the app; every other page is its own file, downloaded the first
// time it is visited. The router waits for it before showing it: while it comes, the page
// that was open stays (on a first visit, the loader below).

/** A route's page, loaded when first needed. */
function page<Module>(load: () => Promise<Module>, pick: (module: Module) => ComponentType) {
  return async () => ({ Component: pick(await load()) });
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    // Opening the app straight on a page other than the home page, while its file comes.
    hydrateFallbackElement: (
      <div className="grid min-h-svh place-items-center">
        <Loader size="lg" label="Cargando…" />
      </div>
    ),
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'mis-torneos',
        handle: { title: 'Mis torneos' },
        lazy: page(
          () => import('./pages/admin/TournamentsPage.tsx'),
          (module) => module.TournamentsPage,
        ),
      },
      {
        path: 'perfil',
        handle: { title: 'Mi perfil' },
        lazy: page(
          () => import('./pages/account/ProfilePage.tsx'),
          (module) => module.ProfilePage,
        ),
      },
      // The superuser's panel: every account (and its subscription, activated by hand) and
      // every tournament. Anyone else sees «Página no encontrada».
      {
        path: 'admin',
        handle: { title: 'Administración' },
        lazy: page(
          () => import('./pages/admin/AdminPage.tsx'),
          (module) => module.AdminPage,
        ),
      },
      // Transmisión: the tournaments shared with the account to run their live scoreboards,
      // the link that joins one, and its scoreboards.
      {
        path: 'transmisiones',
        handle: { title: 'Transmisiones' },
        lazy: page(
          () => import('./pages/broadcast/BroadcastsPage.tsx'),
          (module) => module.BroadcastsPage,
        ),
      },
      {
        path: 'transmision/unirse/:code',
        handle: { title: 'Unirse a una transmisión' },
        lazy: page(
          () => import('./pages/broadcast/JoinBroadcastPage.tsx'),
          (module) => module.JoinBroadcastPage,
        ),
      },
      {
        path: 'transmision/:slug',
        handle: { title: 'Transmisión' },
        lazy: page(
          () => import('./pages/broadcast/BroadcastPage.tsx'),
          (module) => module.BroadcastPage,
        ),
      },
      // The links of the account emails.
      {
        path: 'verificar',
        handle: { title: 'Confirmar correo' },
        lazy: page(
          () => import('./pages/auth/AccountLinkPages.tsx'),
          (module) => module.VerifyEmailPage,
        ),
      },
      {
        path: 'restablecer',
        handle: { title: 'Contraseña nueva' },
        lazy: page(
          () => import('./pages/auth/AccountLinkPages.tsx'),
          (module) => module.ResetPasswordPage,
        ),
      },
      {
        // Tournament dashboard: where everything about one tournament is managed
        path: 'torneos/:slug',
        lazy: page(
          () => import('./layouts/TournamentLayout.tsx'),
          (module) => module.TournamentLayout,
        ),
        children: [
          {
            index: true,
            handle: { title: 'Resumen del torneo' },
            lazy: page(
              () => import('./pages/tournament/OverviewPage.tsx'),
              (module) => module.OverviewPage,
            ),
          },
          {
            path: 'participantes',
            handle: { title: 'Participantes' },
            lazy: page(
              () => import('./pages/tournament/ParticipantsPage.tsx'),
              (module) => module.ParticipantsPage,
            ),
          },
          // Partidos › Grupos (partidos/grupos) and Partidos › Llaves (partidos/llaves).
          {
            path: 'partidos/:fase?',
            handle: { title: 'Partidos' },
            lazy: page(
              () => import('./pages/tournament/MatchesPage.tsx'),
              (module) => module.MatchesPage,
            ),
          },
          // Equipos only: where its teams are formed (before Grupos).
          {
            path: 'equipos',
            handle: { title: 'Equipos' },
            lazy: page(
              () => import('./pages/tournament/TeamsPage.tsx'),
              (module) => module.TeamsPage,
            ),
          },
          {
            path: 'grupos',
            handle: { title: 'Grupos' },
            lazy: page(
              () => import('./pages/tournament/GroupsPage.tsx'),
              (module) => module.GroupsPage,
            ),
          },
          {
            path: 'llaves',
            handle: { title: 'Llaves' },
            lazy: page(
              () => import('./pages/tournament/BracketsPage.tsx'),
              (module) => module.BracketsPage,
            ),
          },
          {
            path: 'programacion',
            handle: { title: 'Programación' },
            lazy: page(
              () => import('./pages/tournament/ProgramPage.tsx'),
              (module) => module.ProgramPage,
            ),
          },
          {
            path: 'clasificacion',
            handle: { title: 'Clasificación' },
            lazy: page(
              () => import('./pages/tournament/RankingPage.tsx'),
              (module) => module.RankingPage,
            ),
          },
          {
            path: 'configuracion',
            handle: { title: 'Configuración' },
            lazy: page(
              () => import('./pages/tournament/SettingsPage.tsx'),
              (module) => module.SettingsPage,
            ),
          },
        ],
      },
      // The legal documents (constants/legal.ts lists them for the footers).
      {
        path: 'privacidad',
        handle: { title: 'Política de privacidad' },
        lazy: page(
          () => import('./pages/legal/PrivacyPage.tsx'),
          (module) => module.PrivacyPage,
        ),
      },
      {
        path: 'terminos',
        handle: { title: 'Términos y condiciones' },
        lazy: page(
          () => import('./pages/legal/TermsPage.tsx'),
          (module) => module.TermsPage,
        ),
      },
      {
        path: 'cookies',
        handle: { title: 'Política de cookies' },
        lazy: page(
          () => import('./pages/legal/CookiesPage.tsx'),
          (module) => module.CookiesPage,
        ),
      },
      {
        path: 'reembolsos',
        handle: { title: 'Política de reembolsos' },
        lazy: page(
          () => import('./pages/legal/RefundsPage.tsx'),
          (module) => module.RefundsPage,
        ),
      },
      { path: '*', handle: { title: 'Página no encontrada' }, element: <NotFoundPage /> },
    ],
  },
  {
    // The public pages (players and spectators, without a session), with a look of their own:
    // every public tournament (any sport, with a search), and each one's page, where its QR
    // goes straight (Inicio, En vivo, Grupos, Llaves, Horario; a table's, a match's and a
    // player's page).
    path: '/resultados',
    lazy: page(
      () => import('./pages/portal/PublicTournamentsPage.tsx'),
      (module) => module.PublicTournamentsPage,
    ),
    hydrateFallbackElement: <div className="min-h-svh bg-court-bg" />,
  },
  {
    // The draw of a public tournament's groups or brackets, to print (a new tab, its own white
    // page: outside the portal's layout).
    path: '/resultados/:code/imprimir/:sheet',
    lazy: page(
      () => import('./pages/portal/PortalPrintPage.tsx'),
      (module) => module.PortalPrintPage,
    ),
    hydrateFallbackElement: <div className="min-h-svh bg-neutral-200" />,
  },
  {
    path: '/resultados/:code',
    lazy: page(
      () => import('./pages/portal/PortalLayout.tsx'),
      (module) => module.PortalLayout,
    ),
    hydrateFallbackElement: <div className="min-h-svh bg-court-bg" />,
    children: [
      {
        index: true,
        lazy: page(
          () => import('./pages/portal/PortalHomePage.tsx'),
          (module) => module.PortalHomePage,
        ),
      },
      {
        path: 'en-vivo',
        lazy: page(
          () => import('./pages/portal/PortalLivePage.tsx'),
          (module) => module.PortalLivePage,
        ),
      },
      {
        path: 'grupos',
        lazy: page(
          () => import('./pages/portal/PortalGroupsPage.tsx'),
          (module) => module.PortalGroupsPage,
        ),
      },
      {
        path: 'llaves',
        lazy: page(
          () => import('./pages/portal/PortalBracketPage.tsx'),
          (module) => module.PortalBracketPage,
        ),
      },
      {
        path: 'horario',
        lazy: page(
          () => import('./pages/portal/PortalSchedulePage.tsx'),
          (module) => module.PortalSchedulePage,
        ),
      },
      {
        // A table's scoreboard, big and point by point, and its matches.
        path: 'mesa/:table',
        lazy: page(
          () => import('./pages/portal/PortalTablePage.tsx'),
          (module) => module.PortalTablePage,
        ),
      },
      {
        // A match: its score, sets (an encounter's matches), players, group or bracket.
        path: 'partido/:key',
        lazy: page(
          () => import('./pages/portal/PortalMatchPage.tsx'),
          (module) => module.PortalMatchPage,
        ),
      },
      {
        // A player's matches, found with «¿Dónde juegas?».
        path: 'jugador/:playerId',
        lazy: page(
          () => import('./pages/portal/PortalPlayerPage.tsx'),
          (module) => module.PortalPlayerPage,
        ),
      },
    ],
  },
  {
    // A table's broadcast overlay (an OBS browser source): only the live scoreboard, on a
    // see-through page, by the table's public code. No app layout, no session.
    path: '/vivo/:code/overlay',
    lazy: page(
      () => import('./pages/live/OverlayPage.tsx'),
      (module) => module.OverlayPage,
    ),
    hydrateFallbackElement: <div />,
  },
  {
    // A table's referee (the tablet or phone at the table), by its referee link: only that
    // table's scoreboard. No app layout (no menus, no other tables), no session.
    path: '/arbitro/:code',
    handle: { title: 'Árbitro de mesa' },
    lazy: page(
      () => import('./pages/broadcast/RefereePage.tsx'),
      (module) => module.RefereePage,
    ),
    hydrateFallbackElement: <div className="min-h-svh bg-neutral-950" />,
  },
  {
    // Print pages (planillas and bracket), opened in a new tab: no app layout around them.
    // The sheet's file is in before the layout shows, so the print dialog (opened by the
    // layout once the data is in) never finds it empty.
    path: '/torneos/:slug/imprimir',
    lazy: page(
      () => import('./pages/print/PrintLayout.tsx'),
      (module) => module.PrintLayout,
    ),
    hydrateFallbackElement: <div className="min-h-svh bg-neutral-200" />,
    children: [
      {
        path: 'grupo/:groupIndex',
        lazy: page(
          () => import('./pages/print/GroupSheetPage.tsx'),
          (module) => module.GroupSheetPage,
        ),
      },
      {
        path: 'grupos/todas',
        lazy: page(
          () => import('./pages/print/AllGroupsSheetPage.tsx'),
          (module) => module.AllGroupsSheetPage,
        ),
      },
      {
        path: 'grupo/:groupIndex/partido/:matchIndex',
        lazy: page(
          () => import('./pages/print/MatchSheetPage.tsx'),
          (module) => module.GroupMatchSheetPage,
        ),
      },
      {
        path: 'partidos',
        lazy: page(
          () => import('./pages/print/MatchSheetPage.tsx'),
          (module) => module.MatchSheetsPage,
        ),
      },
      {
        path: 'partido/:round/:matchIndex',
        lazy: page(
          () => import('./pages/print/MatchSheetPage.tsx'),
          (module) => module.MatchSheetPage,
        ),
      },
      {
        path: 'llaves/:half',
        lazy: page(
          () => import('./pages/print/BracketHalfPage.tsx'),
          (module) => module.BracketHalfPage,
        ),
      },
      {
        path: 'informe',
        lazy: page(
          () => import('./pages/print/ReportPage.tsx'),
          (module) => module.ReportPage,
        ),
      },
      {
        path: 'programacion',
        lazy: page(
          () => import('./pages/print/ProgramSheetPage.tsx'),
          (module) => module.ProgramSheetPage,
        ),
      },
    ],
  },
]);

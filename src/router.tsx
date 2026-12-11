import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout.tsx';
import { TournamentLayout } from './layouts/TournamentLayout.tsx';
import { ProfilePage } from './pages/account/ProfilePage.tsx';
import { TournamentsPage } from './pages/admin/TournamentsPage.tsx';
import { ResetPasswordPage, VerifyEmailPage } from './pages/auth/AccountLinkPages.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { BracketHalfPage } from './pages/print/BracketHalfPage.tsx';
import { GroupSheetPage } from './pages/print/GroupSheetPage.tsx';
import {
  GroupMatchSheetPage,
  MatchSheetPage,
  MatchSheetsPage,
} from './pages/print/MatchSheetPage.tsx';
import { PrintLayout } from './pages/print/PrintLayout.tsx';
import { ProgramSheetPage } from './pages/print/ProgramSheetPage.tsx';
import { ReportPage } from './pages/print/ReportPage.tsx';
import { BracketsPage } from './pages/tournament/BracketsPage.tsx';
import { GroupsPage } from './pages/tournament/GroupsPage.tsx';
import { MatchesPage } from './pages/tournament/MatchesPage.tsx';
import { OverviewPage } from './pages/tournament/OverviewPage.tsx';
import { ParticipantsPage } from './pages/tournament/ParticipantsPage.tsx';
import { ProgramPage } from './pages/tournament/ProgramPage.tsx';
import { RankingPage } from './pages/tournament/RankingPage.tsx';
import { SettingsPage } from './pages/tournament/SettingsPage.tsx';
import { TeamsPage } from './pages/tournament/TeamsPage.tsx';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'mis-torneos', element: <TournamentsPage /> },
      { path: 'perfil', element: <ProfilePage /> },
      // The links of the account emails.
      { path: 'verificar', element: <VerifyEmailPage /> },
      { path: 'restablecer', element: <ResetPasswordPage /> },
      {
        // Tournament dashboard: where everything about one tournament is managed
        path: 'torneos/:slug',
        element: <TournamentLayout />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: 'participantes', element: <ParticipantsPage /> },
          // Partidos › Grupos (partidos/grupos) and Partidos › Llaves (partidos/llaves).
          { path: 'partidos/:fase?', element: <MatchesPage /> },
          // Equipos only: where its teams are formed (before Grupos).
          { path: 'equipos', element: <TeamsPage /> },
          { path: 'grupos', element: <GroupsPage /> },
          { path: 'llaves', element: <BracketsPage /> },
          { path: 'programacion', element: <ProgramPage /> },
          { path: 'clasificacion', element: <RankingPage /> },
          { path: 'configuracion', element: <SettingsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Print pages (planillas and bracket), opened in a new tab: no app layout around them.
    path: '/torneos/:slug/imprimir',
    element: <PrintLayout />,
    children: [
      { path: 'grupo/:groupIndex', element: <GroupSheetPage /> },
      { path: 'grupo/:groupIndex/partido/:matchIndex', element: <GroupMatchSheetPage /> },
      { path: 'partidos', element: <MatchSheetsPage /> },
      { path: 'partido/:round/:matchIndex', element: <MatchSheetPage /> },
      { path: 'llaves/:half', element: <BracketHalfPage /> },
      { path: 'informe', element: <ReportPage /> },
      { path: 'programacion', element: <ProgramSheetPage /> },
    ],
  },
]);

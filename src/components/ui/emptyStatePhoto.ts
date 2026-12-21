import { createContext } from 'react';

/**
 * The photo the empty states show on top (EmptyState): a tournament's pages give their sport's,
 * so every «nothing here yet» of a tournament carries its place. None given: a general one.
 */
export const EmptyStatePhotoContext = createContext<string | null>(null);

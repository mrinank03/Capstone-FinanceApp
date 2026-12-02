/**
 * Which filed tax return the ITR screen shows.
 *
 * The phone's Tax app and the "return filed" notification both open the ITR
 * overlay (overlay id `itr`) on a particular return; this holds that id.
 */

import { create } from 'zustand';
import { api } from '../services/api';
import { useOverlayStore } from './overlay';
import { usePhoneStore } from './phone';
import { useGameStore } from './game';

interface TaxStore {
    returnId: string | null;
    /** Open a filed return on the half-screen ITR panel, and mark it seen. */
    openReturn: (id: string) => void;
}

export const useTaxStore = create<TaxStore>((set) => ({
    returnId: null,
    openReturn: (id) => {
        set({ returnId: id });
        usePhoneStore.getState().setOpen(false);
        useOverlayStore.getState().openOverlay('itr');
        api.post(`/api/tax/returns/${id}/seen`)
            .then(() => useGameStore.getState().refreshGameState())
            .catch(() => {});
    },
}));

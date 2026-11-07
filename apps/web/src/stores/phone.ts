/**
 * Whether the phone is open, and which app is on screen.
 *
 * This used to be local state inside Phone.tsx. It lives in a store so the
 * first-run tutorial can both read it (wait for "open the Finances app") and
 * set it (resume a reload at that step with the phone already open).
 */

import { create } from 'zustand';

interface PhoneStore {
    open: boolean;
    appId: string | null;
    setOpen: (open: boolean) => void;
    setAppId: (appId: string | null) => void;
}

export const usePhoneStore = create<PhoneStore>((set) => ({
    open: false,
    appId: null,
    setOpen: (open) => set(open ? { open } : { open, appId: null }),
    setAppId: (appId) => set({ appId }),
}));

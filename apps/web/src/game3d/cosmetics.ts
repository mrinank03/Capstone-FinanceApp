// Cosmetics catalog — re-exported from @fincraft/shared.
//
// The catalog moved to the shared package so the API can price and authorise
// purchases; it used to live only here, which is why the Style Studio and
// Dealership "bought" items into localStorage without debiting cash.
//
// This module stays as the import path for the 3D renderer (AvatarModel reads
// `type`/`variant`/`color` to build geometry) so nothing under game3d/ changed.

export type {
    AccessoryType,
    Accessory,
    ColorOption,
    Vehicle,
    CosmeticKind,
} from '@fincraft/shared';

export {
    ACCESSORIES,
    ACCESSORY_TYPES,
    getAccessory,
    BODY_COLORS,
    SKIN_TONES,
    PANTS_COLORS,
    VEHICLES,
    getVehicle,
    findCosmetic,
    DEFAULT_APPEARANCE,
    STARTER_COSMETICS,
} from '@fincraft/shared';

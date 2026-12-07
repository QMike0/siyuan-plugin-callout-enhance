import { fetchSyncPost } from "siyuan";
import { CalloutTypeItem } from "../utils/callout_types";

const BUILTIN_KEYS: Record<string, string> = {
    NOTE: "calloutNote", TIP: "calloutTip", IMPORTANT: "calloutImportant",
    WARNING: "calloutWarning", CAUTION: "calloutCaution",
};
const pathFor = (key: string) => `editor.slash.menu.${key}`;

type EntryProfile = {
    id: string; name: string; defaults: string;
    entries: Record<string, boolean>; orders: Record<string, string[]>;
};
export type EntryVisibility = { version: number; active: string; profiles: EntryProfile[] };
export type NativeSlashState = {
    profileId: string; previousActive: string; created: boolean;
    before: Record<string, boolean>; applied: Record<string, boolean>;
};

export function planNativeCalloutVisibility(
    source: EntryVisibility,
    items: CalloutTypeItem[],
    state?: NativeSlashState,
): { config: EntryVisibility; state?: NativeSlashState; changed: boolean } {
    const config: EntryVisibility = JSON.parse(JSON.stringify(source));
    const desired: Record<string, boolean> = {};
    for (const [label, key] of Object.entries(BUILTIN_KEYS)) {
        const item = items.find((candidate) => candidate.label.toUpperCase() === label);
        desired[pathFor(key)] = !!item && item.enabled && item.showInSlash !== false;
    }
    // Default installation leaves the user's native menu preferences alone.
    if (!state && Object.values(desired).every(Boolean)) return { config, changed: false };
    // A user-selected host profile takes precedence over the plugin's old profile.
    if (state && config.active !== state.profileId) return { config, state, changed: false };
    let profile = config.profiles.find((item) => item.id === config.active);
    if (!state) {
        state = { profileId: profile?.id || `callout-enhance-${Date.now()}`,
            previousActive: config.active, created: !profile, before: {}, applied: {} };
        if (!profile) {
            profile = { id: state.profileId, name: "Callout Enhance", defaults: config.active,
                entries: {}, orders: {} };
            config.profiles.push(profile);
            config.active = profile.id;
        }
        for (const key of Object.keys(desired)) {
            if (typeof profile.entries[key] === "boolean") state.before[key] = profile.entries[key];
        }
    }
    if (!profile) return { config, state, changed: false };
    state = { ...state, applied: { ...state.applied } };
    for (const [key, visible] of Object.entries(desired)) {
        profile.entries[key] = visible;
        state.applied[key] = visible;
    }
    return { config, state, changed: JSON.stringify(source) !== JSON.stringify(config) };
}

export function restoreNativeCalloutVisibility(source: EntryVisibility, state: NativeSlashState) {
    const config: EntryVisibility = JSON.parse(JSON.stringify(source));
    const profile = config.profiles.find((item) => item.id === state.profileId);
    if (!profile) return config;
    // Restore only values still owned by us; preserve subsequent native settings edits.
    for (const [key, applied] of Object.entries(state.applied)) {
        if (profile.entries[key] !== applied) continue;
        if (typeof state.before[key] === "boolean") profile.entries[key] = state.before[key];
        else delete profile.entries[key];
    }
    if (state.created && !Object.keys(profile.entries).length && !Object.keys(profile.orders).length &&
        profile.name === "Callout Enhance") {
        config.profiles = config.profiles.filter((item) => item !== profile);
        if (config.active === profile.id) config.active = state.previousActive;
    }
    return config;
}

async function configRequest(path: string, data: object, signal?: AbortSignal) {
    if (!signal) return fetchSyncPost(path, data);
    const response = await window.fetch(path, { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal });
    return response.json();
}

export async function readNativeSlashVisibility(signal?: AbortSignal): Promise<EntryVisibility | null> {
    const response = await configRequest("/api/system/getConf", {}, signal);
    if (response.code !== 0) throw new Error("Could not read native entry preferences");
    const value = response.data?.conf?.appearance?.entryVisibility;
    if (!value || !Array.isArray(value.profiles) || typeof value.active !== "string") return null;
    return value;
}

/** The same supported settings patch used by SiYuan's native entry manager. */
export async function saveNativeSlashVisibility(config: EntryVisibility, signal?: AbortSignal) {
    const response = await configRequest("/api/setting/patch", { appearance: { entryVisibility: config } }, signal);
    if (response.code !== 0) throw new Error("Could not save native entry preferences");
    const host = window as Window & { siyuan?: { config?: { appearance?: { entryVisibility?: EntryVisibility } } } };
    if (host.siyuan?.config?.appearance) host.siyuan.config.appearance.entryVisibility = config;
    window.dispatchEvent(new CustomEvent("siyuan-entry-visibility"));
}

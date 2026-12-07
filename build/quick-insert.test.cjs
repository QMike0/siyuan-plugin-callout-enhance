const assert = require("node:assert/strict");
const path = require("node:path");
const { test } = require("node:test");
const { buildSync } = require("esbuild");

function load(file) {
    const code = buildSync({ entryPoints: [path.resolve(__dirname, "../src", file)],
        bundle: true, platform: "node", format: "cjs", external: ["siyuan"], write: false,
    }).outputFiles[0].text;
    const module = { exports: {} };
    new Function("module", "exports", "require", code)(module, module.exports, (name) => {
        assert.equal(name, "siyuan");
        return {};
    });
    return module.exports;
}
const settings = load("utils/settings.ts");
const quick = load("features/quick_insert.ts");
const native = load("core/native_slash.ts");
const defaults = settings.createDefaultCalloutSettings();
const custom = { id: "stable-custom", label: "我的笔记", keywords: ["阅读", "批注"],
    pastLabels: [], icon: "NOTE", color: "#123456", enabled: true, order: 99 };

test("old settings get slash defaults without selecting a favorite or changing IDs", () => {
    const old = { ...defaults, callouts: [...defaults.callouts, custom] };
    delete old.favoriteCalloutId;
    const result = settings.normalizeCalloutSettings(old);
    assert.equal(result.favoriteCalloutId, "");
    assert.equal(result.callouts.at(-1).id, custom.id);
    assert.ok(result.callouts.every((item) => item.showInSlash === true));
});

test("visibility, enabled state and ordering select only the requested types", () => {
    const items = [{ ...custom, id: "hidden", showInSlash: false },
        { ...custom, id: "disabled", enabled: false }, { ...custom, order: 4 },
        { ...custom, id: "first", order: 1 }];
    assert.deepEqual(quick.getQuickInsertTypes(items).map((item) => item.id), ["first", custom.id]);
    assert.equal(items[0].id, "hidden", "sorting must not mutate stored settings");
});

test("favorite ID survives rename, hidden slash entry, deletion and disabling", () => {
    const renamed = { ...custom, label: "新笔记", showInSlash: false };
    assert.equal(quick.resolveFavoriteCallout([renamed], custom.id).item.label, "新笔记");
    assert.equal(quick.resolveFavoriteCallout([custom], "").reason, "none");
    assert.equal(quick.resolveFavoriteCallout([], custom.id).reason, "missing");
    assert.equal(quick.resolveFavoriteCallout([{ ...custom, enabled: false }], custom.id).reason, "disabled");
    assert.equal(settings.normalizeCalloutSettings({ ...defaults, favoriteCalloutId: "deleted" }).favoriteCalloutId, "deleted");
});

test("slash HTML escapes custom labels and icon attribute delimiters", () => {
    const html = quick.quickInsertMenuHtml({ ...custom, label: '<img src=x onerror="alert(1)">' });
    assert.ok(!html.includes("<img"));
    assert.ok(html.includes("&lt;img"));
    assert.ok(!html.includes('style="mask-image:url("'));
});

test("default installation leaves native menu preferences unchanged", () => {
    const config = { version: 7, active: "full", profiles: [] };
    const result = native.planNativeCalloutVisibility(config, defaults.callouts);
    assert.equal(result.changed, false);
    assert.equal(result.state, undefined);
    assert.deepEqual(result.config, config);
});

test("hiding native callouts changes only their five entries and restores the host", () => {
    const config = { version: 7, active: "full", profiles: [] };
    const hidden = defaults.callouts.map((item) => ({ ...item, showInSlash: false }));
    const plan = native.planNativeCalloutVisibility(config, hidden);
    assert.equal(plan.changed, true);
    const entries = plan.config.profiles[0].entries;
    assert.equal(Object.keys(entries).length, 5);
    assert.ok(Object.keys(entries).every((key) => key.startsWith("editor.slash.menu.callout")));
    assert.ok(Object.values(entries).every((value) => value === false));
    assert.deepEqual(config, { version: 7, active: "full", profiles: [] });
    assert.deepEqual(native.restoreNativeCalloutVisibility(plan.config, plan.state), config);
});

test("native recovery preserves unrelated commands, profiles, orders and later user changes", () => {
    const config = { version: 7, active: "user", profiles: [{ id: "user", name: "Mine", defaults: "full",
        entries: { "editor.slash.menu.table": false, "editor.slash.menu.calloutNote": false },
        orders: { "editor.slash.menu": ["heading1", "table", "calloutNote"] } }] };
    const hidden = defaults.callouts.map((item) => ({ ...item, showInSlash: false }));
    const plan = native.planNativeCalloutVisibility(config, hidden);
    plan.config.profiles[0].entries["editor.slash.menu.calloutTip"] = true;
    const restored = native.restoreNativeCalloutVisibility(plan.config, plan.state);
    assert.equal(restored.profiles[0].entries["editor.slash.menu.table"], false);
    assert.equal(restored.profiles[0].entries["editor.slash.menu.calloutNote"], false);
    assert.equal(restored.profiles[0].entries["editor.slash.menu.calloutTip"], true);
    assert.deepEqual(restored.profiles[0].orders, config.profiles[0].orders);
});

test("switching the host profile is respected and modified generated profiles are retained", () => {
    const plan = native.planNativeCalloutVisibility({ version: 7, active: "full", profiles: [] }, []);
    plan.config.profiles[0].orders["editor.slash.menu"] = ["table", "heading1"];
    plan.config.active = "simple";
    assert.equal(native.planNativeCalloutVisibility(plan.config, [], plan.state).changed, false);
    const restored = native.restoreNativeCalloutVisibility(plan.config, plan.state);
    assert.equal(restored.active, "simple");
    assert.equal(restored.profiles.length, 1);
    assert.deepEqual(restored.profiles[0].entries, {});
});

import { Plugin, IOperation, showMessage } from "siyuan";
import "./index.scss";
import { closestTitleFromTarget, focusNewBlockEditableStart, getCalloutFromEventTarget, getSelectionCallout, isInsideAVRichTextEditor, placeCaretAtEnd } from "./utils/dom";
import { cleanCalloutOuterHTML, getCalloutBodyContainer, getCalloutBodyLineCount, hasCalloutBody, isCalloutSettingsPreview } from "./utils/callout";
import { getParentBlockLikeSiyuan, shouldFocusCalloutTitleOnBodyArrowLeft } from "./utils/getBlock";
import { createTransaction, getCurrentProtyle } from "./core/api";
import {
    countCalloutsBySubtypes,
    countCalloutsForTypeItem,
    type CalloutBlockCountResult,
    isEditorReadOnly,
    isPublishService,
    isWorkspaceReadOnly,
} from "./core/cl_api";
import { deleteCallout } from "./features/callout_delete";
import {
    isCalloutLogicallyFolded,
    setFoldState,
    settleAllCalloutFoldAnimations,
} from "./features/callout_fold";
import { toggleCalloutScrollLimit } from "./features/callout_scroll_limit";
import { ensureCalloutTitleEditable } from "./features/title_edit";
import { CompletionSession, handleCompletionCompositionEnd, handleCompletionCompositionStart, handleCompletionInput, handleCompletionKeydown, handleCompletionMousedown, handleSelectionChange, hideCompletionMenu } from "./features/completion_menu";
import { CalloutTypeItem, getCalloutPreviewTitle, isProtectedCalloutType } from "./utils/callout_types";
import { getQuickInsertTypes, insertQuickCallout, quickInsertMenuHtml, resolveFavoriteCallout } from "./features/quick_insert";
import { planNativeCalloutVisibility, readNativeSlashVisibility, restoreNativeCalloutVisibility, saveNativeSlashVisibility } from "./core/native_slash";
import { CalloutEnhanceSettings, createDefaultCalloutSettings, getResolvedCalloutTypes, isDefaultAppearancePreset, normalizeCalloutSettings, prepareCalloutSettings, SETTINGS_SCHEMA_VERSION } from "./utils/settings";
import { getCalloutHeaderHitAreas, isFoldButtonHit, type CalloutHeaderHitAreas } from "./utils/callout_header_hit";
import { CalloutLayoutSettings, normalizeCalloutLayout } from "./utils/callout_layout_vars";
import {
    applyCalloutDynamicStylesheet,
    buildCalloutDynamicStylesheet,
    DYNAMIC_STYLE_ID,
    removeCalloutDynamicStylesheet,
    removeCalloutExportStylesheet,
    syncCalloutExportStylesheet,
} from "./utils/callout_dynamic_styles";
import { handleCalloutTypeKeydown, hideCalloutTypeMenu, showCalloutTypeMenu } from "./features/type_menu";
import { debugLog, errorLog, setDebugEnabled, warnLog } from "./utils/logger";
import { openSettingsDialog } from "./components/settings_panel";
import { runCleanup, clearLegacyCalloutMetadata, type CleanupResult, type RunCleanupOptions } from "./utils/migration";
import { registerPluginIcons } from "./utils/icons";
import { setPluginI18n, t } from "./utils/i18n";
import {
    removeAllCalloutLiveIconHosts,
    stripCalloutLiveIconRuntime,
    watchSiYuanAppearanceForIconPack,
    watchSiYuanIconScripts,
} from "./utils/callout_live_icon";

const STARTUP_FLAG = "__calloutEnhancePluginInitialized";
const PUBLISH_BODY_CLASS = "callout-enhance-publish-service";
const STORAGE_NAME = "callout-enhance-settings";
const POINTER_HIT_REUSE_MS = 800;

type CachedCalloutPointerHit = {
    block: HTMLElement;
    clientX: number;
    clientY: number;
    timeStamp: number;
    clickX: number;
    clickY: number;
    hit: CalloutHeaderHitAreas;
};

export default class CalloutEnhancePlugin extends Plugin {
    declare data: {
        settings?: CalloutEnhanceSettings;
    };

    private cleanupHandlers: Array<() => void> = [];
    // SiYuan 3.8.7+ loads an independent plugin instance in native settings windows.
    private readonly settingsWindow = document.body.classList.contains("body--settings");
    private unloaded = false;
    private calloutCleanupAbort: AbortController | null = null;
    private lastCalloutPointerHit: CachedCalloutPointerHit | null = null;
    settings: CalloutEnhanceSettings = createDefaultCalloutSettings();
    resolvedCalloutTypes: CalloutTypeItem[] = getResolvedCalloutTypes(this.settings);
    private appearancePreviewLayout: CalloutLayoutSettings | null = null;
    private settingsQueue: Promise<void> = Promise.resolve();
    private settingsChannel: BroadcastChannel | null = null;

    private observer: MutationObserver | null = null;
    isComposing = false;
    private titleBoundEls = new WeakSet<HTMLElement>();

    calloutTypeMenuElement: HTMLDivElement | null = null;
    calloutTypeMenuActiveBlock: HTMLElement | null = null;
    calloutTypeMenuIndex = -1;
    calloutTypeMenuSavedRange: Range | null = null;

    completionMenuElement: HTMLDivElement | null = null;
    completionFiltered: CalloutTypeItem[] = [];
    completionIndex = -1;
    completionVisible = false;
    completionSession: CompletionSession = {
        active: false,
        quote: null,
        start: -1,
        savedRange: null,
    };

    private listen(target: EventTarget, type: string, handler: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) {
        target.addEventListener(type, handler, options as any);
        this.cleanupHandlers.push(() => target.removeEventListener(type, handler, options as any));
    }

    private isBazaarReadmeCallout(block: HTMLElement) {
        return !!block.closest("#configBazaarReadme");
    }

    /** Marketplace README is static HTML. Never turn its titles into editing hosts. */
    private lockBazaarCalloutReadOnly(block: HTMLElement) {
        block.setAttribute("contenteditable", "false");
        block.querySelectorAll<HTMLElement>(".callout-info, .callout-title, .callout-content").forEach((el) => {
            el.setAttribute("contenteditable", "false");
        });
    }

    private initCallout(block: HTMLElement) {
        if (this.isBazaarReadmeCallout(block)) {
            this.lockBazaarCalloutReadOnly(block);
            return;
        }
        if (isCalloutSettingsPreview(block)) {
            block.dataset.enhanced = "true";
            return;
        }
        if (block.dataset?.nodeId) {
            delete block.dataset.deleting;
        }
        // Strip legacy live-icon hosts that may have been persisted into the block HTML.
        stripCalloutLiveIconRuntime(block);
        const titleEl = block.querySelector(".callout-title") as HTMLElement | null;
        if (!titleEl) {
            block.dataset.enhanced = "true";
            return;
        }
        if (isPublishService()) {
            ensureCalloutTitleEditable(titleEl);
            this.titleBoundEls.add(titleEl);
            block.dataset.enhanced = "true";
            return;
        }
        if (!this.titleBoundEls.has(titleEl)) {
            ensureCalloutTitleEditable(titleEl);
            this.titleBoundEls.add(titleEl);
        }
        block.dataset.enhanced = "true";
    }

    private scanAllCallouts() {
        document.querySelectorAll('.callout[data-type="NodeCallout"]').forEach((node) => {
            this.initCallout(node as HTMLElement);
        });
    }

    private updateDynamicCalloutStyles() {
        if (this.unloaded) return;
        const css = buildCalloutDynamicStylesheet({
            settings: this.settings,
            layout: this.getEffectiveCalloutLayout(),
        });
        applyCalloutDynamicStylesheet(css, DYNAMIC_STYLE_ID);
        if (!this.settingsWindow) syncCalloutExportStylesheet(css);
    }

    /** Re-run after sprites/layout settle so `symbol:*` CSS snapshots match the active icon pack. */
    private refreshDynamicCalloutStylesAfterPaint() {
        if (typeof requestAnimationFrame === "undefined") {
            this.updateDynamicCalloutStyles();
            return;
        }
        const frame = requestAnimationFrame(() => this.updateDynamicCalloutStyles());
        this.cleanupHandlers.push(() => cancelAnimationFrame(frame));
    }

    getCalloutTypes() {
        return this.resolvedCalloutTypes;
    }

    /** SQL count of callout blocks matching subtypes (case-insensitive). */
    countCalloutsBySubtypes(subtypes: string[]): Promise<CalloutBlockCountResult> {
        return countCalloutsBySubtypes(subtypes);
    }

    /** Count blocks for one type's label + past labels. */
    countCalloutsForTypeItem(item: Pick<CalloutTypeItem, "label" | "pastLabels">): Promise<CalloutBlockCountResult> {
        return countCalloutsForTypeItem(item);
    }

    isWorkspaceReadOnly() {
        return isWorkspaceReadOnly();
    }

    isEditorReadOnly() {
        return isEditorReadOnly();
    }

    abortCalloutCleanup() {
        this.calloutCleanupAbort?.abort();
    }

    async runCalloutCleanup(
        options: Pick<RunCleanupOptions, "signal" | "onProgress" | "getSettings" | "saveSettings" | "forceClearMetadata" | "progressOffset" | "migrateEndPercent"> & {
            signal?: AbortSignal;
            /** When provided (with `signal`), `abortCalloutCleanup()` aborts this controller. */
            abortController?: AbortController;
        },
    ): Promise<CleanupResult> {
        const ownController = options.signal || options.abortController
            ? null
            : new AbortController();
        const controller = options.abortController ?? ownController;
        this.calloutCleanupAbort = controller;
        const signal = options.signal ?? controller!.signal;
        const getSettings = options.getSettings ?? (() => normalizeCalloutSettings(this.settings));
        const saveSettings = options.saveSettings ?? ((partial) => this.setSettings(partial));
        try {
            return await runCleanup({
                settings: getSettings(),
                getSettings,
                saveSettings,
                signal,
                onProgress: options.onProgress,
                onStylesUpdate: () => this.updateDynamicCalloutStyles(),
                forceClearMetadata: options.forceClearMetadata,
                progressOffset: options.progressOffset,
                migrateEndPercent: options.migrateEndPercent,
            });
        } finally {
            if (this.calloutCleanupAbort === controller) {
                this.calloutCleanupAbort = null;
            }
        }
    }

    async clearLegacyCalloutMetadata(
        options: Partial<Pick<RunCleanupOptions, "getSettings" | "saveSettings">> = {},
    ) {
        const getSettings = options.getSettings ?? (() => normalizeCalloutSettings(this.settings));
        const saveSettings = options.saveSettings ?? ((partial) => this.setSettings(partial));
        await clearLegacyCalloutMetadata({
            getSettings,
            saveSettings,
            onStylesUpdate: () => this.updateDynamicCalloutStyles(),
        });
    }

    private getEffectiveCalloutLayout() {
        return normalizeCalloutLayout(this.appearancePreviewLayout || this.settings.layout);
    }

    previewCalloutLayout(layout: Partial<CalloutLayoutSettings>) {
        this.appearancePreviewLayout = normalizeCalloutLayout({
            ...normalizeCalloutLayout(this.settings.layout),
            ...layout,
        });
        this.updateDynamicCalloutStyles();
    }

    clearAppearancePreview() {
        this.appearancePreviewLayout = null;
        this.updateDynamicCalloutStyles();
    }

    async reloadAppearanceFromDisk() {
        const saved = (await this.loadData(STORAGE_NAME)) as Partial<CalloutEnhanceSettings> | null;
        const normalized = normalizeCalloutSettings(saved);
        this.restoreAppearanceState({
            layout: normalized.layout,
            appearancePresets: normalized.appearancePresets,
            activeAppearancePresetId: normalized.activeAppearancePresetId,
        });
        this.clearAppearancePreview();
    }

    applyCalloutLayout(layout: Partial<CalloutLayoutSettings>) {
        this.clearAppearancePreview();
        this.settings = normalizeCalloutSettings({
            ...this.settings,
            layout: {
                ...normalizeCalloutLayout(this.settings.layout),
                ...layout,
            },
            appearancePresets: this.settings.appearancePresets?.map((preset) => (
                preset.id === this.settings.activeAppearancePresetId && !isDefaultAppearancePreset(preset.id)
                    ? { ...preset, layout: normalizeCalloutLayout({ ...preset.layout, ...layout }) }
                    : preset
            )),
        });
        this.updateDynamicCalloutStyles();
    }

    restoreAppearanceState(settings: Pick<CalloutEnhanceSettings, "layout" | "appearancePresets" | "activeAppearancePresetId">) {
        this.clearAppearancePreview();
        this.settings = normalizeCalloutSettings({
            ...this.settings,
            layout: settings.layout,
            appearancePresets: settings.appearancePresets,
            activeAppearancePresetId: settings.activeAppearancePresetId,
        });
        this.updateDynamicCalloutStyles();
    }

    async setSettings(settings: Partial<CalloutEnhanceSettings>) {
        const pending = this.settingsQueue.then(() => this.applySettings(settings));
        this.settingsQueue = pending.catch(() => {});
        return pending;
    }

    private async applySettings(settings: Partial<CalloutEnhanceSettings>) {
        const current = this.settings;
        // Preserve changes made in the native independent settings window.
        const saved = await this.loadData(STORAGE_NAME);
        if (this.unloaded) return;
        this.settings = normalizeCalloutSettings(saved || this.settings);
        this.settings = normalizeCalloutSettings({
            ...this.settings,
            ...settings,
            callouts: settings.callouts ? settings.callouts : this.settings.callouts,
            layout: settings.layout
                ? { ...normalizeCalloutLayout(this.settings.layout), ...settings.layout }
                : this.settings.layout,
            appearancePresets: settings.appearancePresets ?? this.settings.appearancePresets,
            activeAppearancePresetId: settings.activeAppearancePresetId ?? this.settings.activeAppearancePresetId,
        });
        try {
            await this.persistSettings();
        } catch (error) {
            this.settings = current;
            throw error;
        }
        if (this.unloaded) return;
        this.resolvedCalloutTypes = getResolvedCalloutTypes(this.settings);
        this.updateDynamicCalloutStyles();
        if (settings.debugLogEnabled !== undefined) {
            setDebugEnabled(!!this.settings.debugLogEnabled);
        }
        this.refreshQuickInsertMenu();
        if (!this.settingsWindow) await this.syncNativeSlash();
        this.settingsChannel?.postMessage("settings-saved");
    }

    private async loadSettings() {
        const saved = (await this.loadData(STORAGE_NAME)) as Partial<CalloutEnhanceSettings> | null;
        if (this.unloaded) return;
        const { settings, migrated, fromVersion } = prepareCalloutSettings(saved);
        this.settings = settings;
        this.resolvedCalloutTypes = getResolvedCalloutTypes(this.settings);
        setDebugEnabled(!!this.settings.debugLogEnabled);
        this.updateDynamicCalloutStyles();
        if (migrated) {
            debugLog(`[Settings] Migrated schema v${fromVersion} → v${SETTINGS_SCHEMA_VERSION}`);
            // The appearance-only settings instance must not race the editor's migration write.
            if (!this.settingsWindow) await this.persistSettings();
        }
    }

    private async persistSettings() {
        const response = await this.saveData(STORAGE_NAME, this.settings);
        if (response && response.code !== 0) throw new Error("Could not save callout settings");
    }

    private refreshQuickInsertMenu() {
        if (this.settingsWindow || isPublishService() || this.unloaded) return;
        // Native entries stay native; only custom entries are added, never the whole menu.
        this.protyleSlash = getQuickInsertTypes(this.settings.callouts)
            .filter((item) => !isProtectedCalloutType(item)).map((item) => ({
                id: `callout-${item.id}`,
                filter: [getCalloutPreviewTitle(item), item.label, ...item.keywords, "callout", "提示块"],
                html: quickInsertMenuHtml(item),
                callback: (editor, node) => {
                    const latest = this.settings.callouts.find((candidate) => candidate.id === item.id);
                    if (!latest?.enabled || latest.showInSlash === false || this.unloaded) return;
                    try {
                        if (!insertQuickCallout(editor.protyle, latest, "slash", node)) showMessage(t("quickInsertFailed"));
                    } catch { showMessage(t("quickInsertFailed")); }
                },
            }));
    }

    private async syncNativeSlash() {
        const needsOverride = ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"].some((label) =>
            !this.settings.callouts.some((item) => item.label.toUpperCase() === label &&
                item.enabled && item.showInSlash !== false));
        const previous = this.settings.nativeSlashState;
        if (!needsOverride && !previous) return;
        if (!(window as any).siyuan?.config?.appearance?.entryVisibility) {
            if (this.settings.callouts.some((item) => isProtectedCalloutType(item) && item.showInSlash === false)) {
                showMessage(t("quickInsertNativeUnavailable"));
            }
            return;
        }
        try {
            const config = await readNativeSlashVisibility();
            if (!config || this.unloaded) { if (!this.unloaded) showMessage(t("quickInsertNativeUnavailable")); return; }
            // A completed unload may have restored the host after SDK data saving was closed.
            if (previous && !config.profiles.some((item) => item.id === previous.profileId)) {
                this.settings.nativeSlashState = undefined;
            }
            const plan = planNativeCalloutVisibility(config, this.settings.callouts, this.settings.nativeSlashState);
            if (!plan.changed) return;
            this.settings.nativeSlashState = plan.state;
            await this.persistSettings(); // recovery metadata must precede the host change
            if (this.unloaded) return;
            await saveNativeSlashVisibility(plan.config);
        } catch {
            this.settings.nativeSlashState = previous;
            await this.persistSettings().catch(() => {});
            if (!this.unloaded) showMessage(t("quickInsertNativeUnavailable"));
        }
    }

    private setupQuickInsert() {
        this.refreshQuickInsertMenu();
        if (!this.settingsWindow) this.addCommand({ langKey: "insertFavoriteCallout", hotkey: "", editorCallback: async (protyle) => {
            if (this.unloaded || this.isComposing) return;
            const selection = window.getSelection?.();
            const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
            // Independent windows/frontends need not share a browser storage partition.
            // Resolve the target from the same saved settings before executing the command.
            try { await this.reloadQuickInsertSettings(); }
            catch { showMessage(t("quickInsertFailed")); return; }
            if (this.unloaded) return;
            const target = resolveFavoriteCallout(this.settings.callouts, this.settings.favoriteCalloutId || "");
            if (!target.item) {
                showMessage(t(target.reason === "none" ? "quickInsertNoFavorite" : "quickInsertUnavailable"));
                return;
            }
            const current = selection?.rangeCount ? selection.getRangeAt(0) : null;
            if (!range || !current || range.startContainer !== current.startContainer ||
                range.endContainer !== current.endContainer || range.startOffset !== current.startOffset ||
                range.endOffset !== current.endOffset) return;
            try { insertQuickCallout(protyle, target.item, "command"); }
            catch { showMessage(t("quickInsertFailed")); }
        } });
        const reload = () => {
            const task = this.settingsQueue.then(() => this.reloadQuickInsertSettings());
            this.settingsQueue = task.catch(() => {});
        };
        window.addEventListener?.("focus", reload);
        this.cleanupHandlers.push(() => window.removeEventListener?.("focus", reload));
        if (typeof BroadcastChannel !== "undefined") {
            this.settingsChannel = new BroadcastChannel(`callout-enhance:${this.name}`);
            this.settingsChannel.onmessage = reload;
            this.cleanupHandlers.push(() => this.settingsChannel?.close());
        }
    }

    private async reloadQuickInsertSettings() {
        const saved = await this.loadData(STORAGE_NAME);
        if (this.unloaded || !saved) return;
        this.settings = normalizeCalloutSettings(saved);
        this.resolvedCalloutTypes = getResolvedCalloutTypes(this.settings);
        this.updateDynamicCalloutStyles();
        this.refreshQuickInsertMenu();
        if (!this.settingsWindow) await this.syncNativeSlash();
    }

    async syncBlock(blockElement: HTMLElement, originalHtml?: string, reason: "title" | "fold" | "type" | "scroll" = "title") {
        if (!blockElement || !blockElement.dataset.nodeId) return false;
        if (blockElement.dataset.deleting === "true") return false;
        const blockId = blockElement.dataset.nodeId;
        
        const protyle = getCurrentProtyle(this,blockElement);
        if (!protyle) return false;

        try {
            // 保存清理后的 HTML 用于 undo，避免运行时编辑态属性进入事务数据。
            const previousHtml = cleanCalloutOuterHTML(originalHtml || blockElement);

            // 与思源原生 setFold 保持一致：折叠只更新当前块的 fold 属性，
            // 不用整块 update 覆盖其子树。否则外层 callout 动画结束时提交的
            // HTML 可能覆盖正在折叠/展开的内层 callout，造成箭头和持久化状态回跳。
            if (reason === "fold") {
                const template = document.createElement("template");
                template.innerHTML = previousHtml.trim();
                const previousRoot = template.content.firstElementChild;
                const previousFold = previousRoot?.getAttribute("fold") === "1" ? "1" : "";
                const nextFold = blockElement.getAttribute("fold") === "1" ? "1" : "";
                if (nextFold === previousFold) {
                    debugLog("[Block/fold] No changes for block", blockId);
                    return true;
                }

                const ok = createTransaction(
                    protyle,
                    [{
                        action: "setAttrs",
                        id: blockId,
                        data: JSON.stringify({ fold: nextFold }),
                    }],
                    [{
                        action: "setAttrs",
                        id: blockId,
                        data: JSON.stringify({ fold: previousFold }),
                    }],
                );
                if (!ok) {
                    warnLog("[WARN] Transaction API unavailable during block save (fold)", { blockId });
                    errorLog("[ERROR] Block save transaction failed (fold) for block", blockId);
                    showMessage(t("transactionBlockSaveFailed"));
                    return false;
                }
                return true;
            }

            const newHtml = cleanCalloutOuterHTML(blockElement);
            
            // 只在内容真正改变时才发送事务
            if (newHtml === previousHtml) {
                debugLog(`[Block/${reason}] No changes for block`, blockId);
                return true;
            }

            debugLog(`[Block/${reason}] Saving block`, blockId);
            
            const doOperations: IOperation[] = [{
                action: "update",
                id: blockId,
                data: newHtml,
            }];
            
            const undoOperations: IOperation[] = [{
                action: "update",
                id: blockId,
                data: previousHtml,
            }];
            
            const ok = createTransaction(protyle, doOperations, undoOperations);
            if (!ok) {
                warnLog(`[WARN] Transaction API unavailable during block save (${reason})`, { blockId });
                errorLog(`[ERROR] Block save transaction failed (${reason}) for block`, blockId);
                showMessage(t("transactionBlockSaveFailed"));
                return false;
            }
            return true;
        } catch (err) {
            errorLog("[ERROR] Title save exception for block", blockId, ":", err);
            return false;
        }
    }

    private handleBodyArrowLeft = (e: KeyboardEvent) => {
        if (e.key !== "ArrowLeft") return;
        if (closestTitleFromTarget(e.target)) return;

        const currentCallout = getSelectionCallout();
        if (!currentCallout || isInsideAVRichTextEditor(currentCallout)) return;

        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return;
        const range = sel.getRangeAt(0);
        if (!range.collapsed) return;

        const content = getCalloutBodyContainer(currentCallout);
        if (!content) return;
        if (!shouldFocusCalloutTitleOnBodyArrowLeft(content, range)) return;

        const title = currentCallout.querySelector(".callout-title") as HTMLElement | null;
        if (!title) return;

        ensureCalloutTitleEditable(title);
        title.focus();
        placeCaretAtEnd(title);
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
    };

    // 模拟的是思源笔记源码app/src/protyle/wysiwyg/getBlock.ts的getParentBlock函数
    private moveEmptyCalloutBodyBlockAfterCallout = async (callout: HTMLElement, sourceTarget: EventTarget | null) => {
        const blockId = callout.dataset.nodeId || "";
        const content = getCalloutBodyContainer(callout);
        const bodyBlock = Array.from(content.children).find((child) => {
            const el = child as HTMLElement;
            return !el.classList.contains("protyle-attr") && !el.classList.contains("callout-title") && !el.classList.contains("callout-info") && !!el.getAttribute("data-node-id");
        }) as HTMLElement | undefined;
        const bodyBlockId = bodyBlock?.dataset.nodeId || "";
        const protyle = getCurrentProtyle(this, callout, sourceTarget instanceof Node ? sourceTarget : callout);

        if (!blockId || !bodyBlock || !bodyBlockId || !protyle) {
            warnLog("[WARN] Empty callout enter failed: missing context", { blockId, bodyBlockId });
            return false;
        }

        const originalCalloutHtml = cleanCalloutOuterHTML(callout);
        const originalBodyBlockHtml = bodyBlock.outerHTML;
        const parentBlockElement = getParentBlockLikeSiyuan(bodyBlock);
        const previousSibling = callout.previousElementSibling as HTMLElement | null;
        const previousID = previousSibling?.getAttribute("data-node-id") || "";
        const parentID = getParentBlockLikeSiyuan(callout)?.getAttribute("data-node-id") || (protyle as any).block?.parentID || "";
        if (!parentBlockElement || parentBlockElement !== callout || !parentID) {
            warnLog("[WARN] Empty callout enter failed: invalid parent context", { blockId, bodyBlockId, parentID });
            return false;
        }

        bodyBlock.remove();
        callout.replaceWith(bodyBlock);
        focusNewBlockEditableStart(bodyBlock);

        const doOperations: IOperation[] = [
            { action: "delete", id: blockId },
            { action: "insert", id: bodyBlockId, previousID, parentID, data: originalBodyBlockHtml },
        ];
        const undoOperations: IOperation[] = [
            { action: "delete", id: bodyBlockId },
            { action: "insert", id: blockId, previousID, parentID, data: originalCalloutHtml },
        ];
        const ok = createTransaction(protyle, doOperations, undoOperations);
        if (!ok) {
            bodyBlock.remove();
            if (callout.isConnected) {
                content.insertAdjacentElement("afterbegin", bodyBlock);
            } else {
                const wrapper = document.createElement("div");
                wrapper.innerHTML = originalCalloutHtml;
                const restoredCallout = wrapper.firstElementChild as HTMLElement | null;
                if (restoredCallout) bodyBlock.replaceWith(restoredCallout);
            }
            warnLog("[WARN] Transaction API unavailable during empty callout enter", { blockId, bodyBlockId });
            showMessage(t("transactionEmptyCalloutEnterFailed"));
            return false;
        }
        return true;
    };

    private readCalloutPointerHit(block: HTMLElement, e: MouseEvent | PointerEvent): CachedCalloutPointerHit {
        const rect = block.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        const hit = getCalloutHeaderHitAreas(block);
        return {
            block,
            clientX: e.clientX,
            clientY: e.clientY,
            timeStamp: e.timeStamp,
            clickX,
            clickY,
            hit,
        };
    }

    private getReusableCalloutPointerHit(block: HTMLElement, e: MouseEvent): CachedCalloutPointerHit {
        const cached = this.lastCalloutPointerHit;
        if (cached &&
            cached.block === block &&
            Math.abs(cached.clientX - e.clientX) <= 1 &&
            Math.abs(cached.clientY - e.clientY) <= 1 &&
            Math.abs(e.timeStamp - cached.timeStamp) <= POINTER_HIT_REUSE_MS) {
            this.lastCalloutPointerHit = null;
            return cached;
        }
        this.lastCalloutPointerHit = null;
        return this.readCalloutPointerHit(block, e);
    }

    private guardEmptyCalloutEnter = async (e: KeyboardEvent) => {
        if (e.key !== "Enter") return;
        if (closestTitleFromTarget(e.target)) return;

        const callout = getCalloutFromEventTarget(e.target) || getSelectionCallout();
        if (!callout || isInsideAVRichTextEditor(callout)) return;
        if (callout.dataset.deleting === "true") return;
        if (getCalloutBodyLineCount(callout) > 1) return;
        if (hasCalloutBody(callout)) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const moved = await this.moveEmptyCalloutBodyBlockAfterCallout(callout, e.target);
        if (!moved) {
            await deleteCallout(this, callout);
        }
    };

    /** Publish: block callout header interactions without registering editor edit handlers. */
    private handlePublishCalloutClickGuard = (e: MouseEvent) => {
        const callout = (e.target as HTMLElement | null)?.closest?.('.callout[data-type="NodeCallout"]') as HTMLElement | null;
        if (!callout || isCalloutSettingsPreview(callout)) return;

        const { clickX, clickY, hit } = this.readCalloutPointerHit(callout, e);
        const onTypeIcon = clickX >= hit.typeMenuLeft && clickX <= hit.typeMenuRight && clickY <= hit.firstLineBandBottom;
        const onFold = isFoldButtonHit(hit, clickX, clickY);
        const onTitle = !!(e.target as HTMLElement | null)?.closest?.(".callout-title");

        if (onTypeIcon || onFold || onTitle) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
        }
    };

    private handleGlobalPointerDown = (e: PointerEvent) => {
        if (isPublishService() || isInsideAVRichTextEditor(e.target)) return;
        const callout = (e.target as HTMLElement | null)?.closest?.('.callout[data-type="NodeCallout"]') as HTMLElement | null;
        if (!callout || isCalloutSettingsPreview(callout)) return;
        const pointerHit = this.readCalloutPointerHit(callout, e);
        this.lastCalloutPointerHit = pointerHit;
        const { clickX, clickY, hit } = pointerHit;
        if ((clickX >= hit.typeMenuLeft && clickX <= hit.typeMenuRight && clickY <= hit.firstLineBandBottom) || isFoldButtonHit(hit, clickX, clickY)) {
            e.preventDefault();
            e.stopPropagation();
        }
    };

    /**
     * 阻止思源 protyle mousedown 块级划选接管标题区拖拽。
     * 仅 stopPropagation，保留浏览器原生文本选区行为。
     */
    private handleGlobalTitleMouseDown = (e: MouseEvent) => {
        if (isPublishService() || isInsideAVRichTextEditor(e.target)) return;
        if (e.button !== 0) return;
        const titleEl = closestTitleFromTarget(e.target);
        if (!titleEl) return;
        const callout = titleEl.closest('.callout[data-type="NodeCallout"]') as HTMLElement | null;
        if (!callout || isCalloutSettingsPreview(callout)) return;
        e.stopPropagation();
    };

    private handleGlobalClick = (e: MouseEvent) => {
        if (this.calloutTypeMenuElement && !this.calloutTypeMenuElement.contains(e.target as Node)) {
            hideCalloutTypeMenu(this);
        }
        if (this.completionMenuElement && !this.completionMenuElement.contains(e.target as Node)) {
            hideCompletionMenu(this);
        }

        if (isPublishService() || isInsideAVRichTextEditor(e.target)) return;

        const callout = (e.target as HTMLElement | null)?.closest?.('.callout[data-type="NodeCallout"]') as HTMLElement | null;
        if (!callout || isCalloutSettingsPreview(callout)) return;

        const pointerHit = this.getReusableCalloutPointerHit(callout, e);
        const { clickX, clickY, hit } = pointerHit;
        const blockId = callout.dataset.nodeId;

        if (clickX >= hit.typeMenuLeft && clickX <= hit.typeMenuRight && clickY <= hit.firstLineBandBottom) {
            e.preventDefault();
            e.stopPropagation();
            showCalloutTypeMenu(this, callout, e.clientX, e.clientY);
            return;
        }

        if (isFoldButtonHit(hit, clickX, clickY) && blockId) {
            e.preventDefault();
            e.stopPropagation();
            if ((e.ctrlKey || e.metaKey) && e.button === 0) {
                e.stopImmediatePropagation();
                toggleCalloutScrollLimit(this, callout);
                return;
            }
            const isCurrentlyFolded = isCalloutLogicallyFolded(callout);
            const nextFold = !isCurrentlyFolded;
            void setFoldState(this, callout, nextFold);
        }
    };

    private handleGlobalKeydown = async (e: KeyboardEvent) => {
        const calloutTypeMenuOpen = !!this.calloutTypeMenuElement && !this.calloutTypeMenuElement.classList.contains("fn__none");
        if (calloutTypeMenuOpen && ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Tab", "Escape"].indexOf(e.key) !== -1) {
            handleCalloutTypeKeydown(this, e);
            return;
        }

        if (this.completionVisible && this.completionMenuElement && ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Tab", "Escape"].indexOf(e.key) !== -1) {
            handleCompletionKeydown(this, e);
            return;
        }

        if (isPublishService()) return;

        if (e.key === "ArrowLeft") {
            this.handleBodyArrowLeft(e);
            return;
        }

        if (e.key === "Enter") {
            await this.guardEmptyCalloutEnter(e);
        }
    };



    async onload() {
        if ((window as any)[STARTUP_FLAG]) return;
        (window as any)[STARTUP_FLAG] = true;
        setPluginI18n(this.i18n);
        // Recover stale inline clipping/classes left by an interrupted hot reload.
        settleAllCalloutFoldAnimations();

        if (isPublishService()) {
            document.body.classList.add(PUBLISH_BODY_CLASS);
        }

        registerPluginIcons(this);

        // Remove leftover live-icon hosts from older builds (may exist in open docs).
        removeAllCalloutLiveIconHosts();

        // Phase A: inject defaults before async settings load to reduce first-paint flash.
        this.updateDynamicCalloutStyles();

        // Rebake when icon scripts load/unload, and when Settings → Appearance changes icon pack.
        this.cleanupHandlers.push(
            watchSiYuanIconScripts(() => {
                this.updateDynamicCalloutStyles();
            }),
        );
        this.cleanupHandlers.push(
            watchSiYuanAppearanceForIconPack(this.eventBus, () => {
                this.updateDynamicCalloutStyles();
            }),
        );

        await this.loadSettings();
        if (this.unloaded) return;
        this.refreshDynamicCalloutStylesAfterPaint();
        this.data = { settings: this.settings };
        (window as any).__calloutEnhancePlugin = this;
        this.openSetting = this.openSetting.bind(this);
        if (!isPublishService()) this.setupQuickInsert();
        if (!this.settingsWindow && !isPublishService()) await this.syncNativeSlash();
        if (this.unloaded) return;

        // Marketplace README is static HTML: CSS handles both existing and future callouts.
        // Do not attach editor handlers or a body-wide MutationObserver in this window.
        if (this.settingsWindow) return;

        if (isPublishService()) {
            this.listen(document, "click", this.handlePublishCalloutClickGuard, true);
        } else {
            this.listen(document, "keydown", this.handleGlobalKeydown, true);
            this.listen(document, "pointerdown", this.handleGlobalPointerDown, true);
            this.listen(document, "mousedown", this.handleGlobalTitleMouseDown, true);
            this.listen(document.body, "click", this.handleGlobalClick, true);
            this.listen(document.body, "input", (e) => handleCompletionInput(this, e as InputEvent), true);
            this.listen(document.body, "compositionstart", () => handleCompletionCompositionStart(this), true);
            this.listen(document.body, "compositionend", () => handleCompletionCompositionEnd(this), true);
            this.listen(document.body, "mousedown", (e) => handleCompletionMousedown(this, e as MouseEvent), true);
            this.listen(document.body, "selectionchange", () => handleSelectionChange(this), true);
        }

        this.observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType !== 1) return;
                    const el = node as HTMLElement;
                    // 一次插入整段 callout HTML 时，内层 callout 只是子孙节点，不会单独出现在 addedNodes 里。
                    if (el.classList.contains("callout")) {
                        this.initCallout(el);
                    }
                    el.querySelectorAll?.(".callout").forEach((item) => this.initCallout(item as HTMLElement));
                });
            }
        });
        this.observer.observe(document.body, { childList: true, subtree: true });
    }

    onLayoutReady() {
        if (this.unloaded) return;
        if (!this.settingsWindow) this.scanAllCallouts();
        this.updateDynamicCalloutStyles();
    }

    openSetting() {
        openSettingsDialog(this);
    }

    /** Keep `callout-enhance-settings` on disk so reinstall restores types, pastLabels, tombstone, layout, etc. */
    async uninstall() {
    }

    async onunload() {
        // A settings window may close while loadData or a scheduled paint is still pending.
        this.unloaded = true;
        this.protyleSlash = [];
        // Invalidate pending fold continuations and remove inline clipping
        // before plugin styles/listeners are detached.
        settleAllCalloutFoldAnimations();
        this.clearAppearancePreview();
        this.cleanupHandlers.forEach((fn) => fn());
        this.cleanupHandlers = [];
        this.observer?.disconnect();
        this.observer = null;
        hideCalloutTypeMenu(this);
        hideCompletionMenu(this);
        this.calloutTypeMenuElement?.remove();
        this.calloutTypeMenuElement = null;
        this.completionMenuElement?.remove();
        this.completionMenuElement = null;
        removeCalloutDynamicStylesheet(DYNAMIC_STYLE_ID);
        removeCalloutExportStylesheet();
        // Ensure no leftover live-icon DOM remains after disable (avoids huge orphan SVGs).
        removeAllCalloutLiveIconHosts();
        document.body.classList.remove(PUBLISH_BODY_CLASS);
        if ((window as any).__calloutEnhancePlugin === this) {
            delete (window as any).__calloutEnhancePlugin;
        }
        delete (window as any)[STARTUP_FLAG];
        // SDK data requests may stop resolving after disposal. Never wait for them
        // before releasing local resources or write SDK settings during removal.
        if (!this.settingsWindow && !isPublishService() && this.settings.nativeSlashState) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 1200);
            try {
                const native = await readNativeSlashVisibility(controller.signal);
                if (native) await saveNativeSlashVisibility(
                    restoreNativeCalloutVisibility(native, this.settings.nativeSlashState), controller.signal);
            } catch { warnLog("[Quick insert] Native menu recovery is retained for next load"); }
            finally { clearTimeout(timer); }
        }
    }
}

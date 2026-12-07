import { IProtyle } from "siyuan";
import { CalloutTypeItem, getCalloutPreviewTitle, resolveCalloutIconPaint } from "../utils/callout_types";
import { isInsideAVRichTextEditor } from "../utils/dom";

type CalloutLute = {
    Md2BlockDOM: (markdown: string) => string;
    Blockquote2Callout: (html: string) => string;
};

/** Use SiYuan's own conversion, just like the existing quote completion. */
export function buildQuickInsertCallout(lute: CalloutLute, item: CalloutTypeItem) {
    const template = document.createElement("template");
    template.innerHTML = lute.Blockquote2Callout(lute.Md2BlockDOM("> [!NOTE]\n> \n"));
    const block = template.content.firstElementChild as HTMLElement | null;
    const title = block?.querySelector(".callout-title");
    const body = block?.querySelector<HTMLElement>(".callout-content [contenteditable=true]");
    if (block?.dataset.type !== "NodeCallout" || !title || !body) {
        throw new Error("Native callout conversion unavailable");
    }
    block.dataset.subtype = item.label.toUpperCase();
    title.textContent = getCalloutPreviewTitle(item);
    return { html: block.outerHTML, id: block.dataset.nodeId };
}

export function canQuickInsert(protyle: IProtyle, range: Range | null) {
    const editor = protyle?.wysiwyg?.element;
    const host = window as Window & { siyuan?: { isPublish?: boolean; config?: {
        readonly?: boolean; editor?: { readOnly?: boolean };
    } } };
    if (!editor?.isConnected || protyle.disabled || host.siyuan?.isPublish ||
        host.siyuan?.config?.readonly || host.siyuan?.config?.editor?.readOnly ||
        protyle.options?.history?.created || protyle.options?.history?.snapshot || !range ||
        !editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return false;
    const active = document.activeElement;
    if (active && active !== document.body && !editor.contains(active)) return false;
    return !isInsideAVRichTextEditor(range.startContainer);
}

/** Both entry points use the official block insertion, including its undo transaction. */
export function insertQuickCallout(
    protyle: IProtyle,
    item: CalloutTypeItem,
    source: "command" | "slash",
    expectedBlock?: HTMLElement,
) {
    const selection = window.getSelection();
    const original = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    if (!canQuickInsert(protyle, original)) return false;
    const element = original.startContainer.nodeType === Node.ELEMENT_NODE
        ? original.startContainer as HTMLElement : original.startContainer.parentElement;
    const block = element?.closest<HTMLElement>("[data-node-id]");
    // Native table/AV cells cannot contain callouts. Never fall back to another editor.
    if (!block || (expectedBlock && block !== expectedBlock) ||
        element?.closest(".av, .table, [data-type=NodeTable]")) return false;
    const range = original.cloneRange();
    if (source === "slash") {
        // SiYuan selects the trigger and search text before invoking this callback.
        // Only that native range may be consumed; never select a whole paragraph.
        if (!/^[\/、][^\n\/、]*$/.test(range.toString())) return false;
        if (!block.contains(range.endContainer)) return false;
    } else {
        const editable = element?.closest<HTMLElement>("[contenteditable=true]");
        if (!editable || !block.contains(editable)) return false;
        range.selectNodeContents(editable);
        range.collapse(false);
    }
    const instance = protyle.getInstance?.();
    if (!instance?.insert) return false;
    const data = buildQuickInsertCallout(protyle.lute as unknown as CalloutLute, item);
    selection.removeAllRanges();
    selection.addRange(range);
    // isBlock keeps ordinary text intact and consumes an empty paragraph natively.
    instance.insert(data.html, true);
    const inserted = protyle.wysiwyg.element.querySelector<HTMLElement>(`[data-node-id="${data.id}"]`);
    const body = inserted?.querySelector<HTMLElement>(".callout-content [contenteditable=true]");
    if (body) {
        body.focus();
        const caret = document.createRange();
        caret.selectNodeContents(body);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
        protyle.toolbar.range = caret;
    }
    return !!inserted;
}

export function getQuickInsertTypes(items: CalloutTypeItem[]) {
    return items.filter((item) => item.enabled && item.showInSlash !== false)
        .slice().sort((a, b) => a.order - b.order);
}

export function quickInsertMenuHtml(item: CalloutTypeItem) {
    const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[char]));
    const paint = resolveCalloutIconPaint(item.icon, item.label);
    const image = paint.mode === "image" ? `background-image:${paint.url};background-size:contain;background-repeat:no-repeat`
        : `background-color:currentColor;mask-image:${paint.url};-webkit-mask-image:${paint.url};mask-size:contain;-webkit-mask-size:contain;mask-repeat:no-repeat`;
    return `<div class="b3-list-item__first"><span class="b3-list-item__graphic callout-enhance-menu-icon" style="${escape(image)}"></span><span class="b3-list-item__text">${escape(getCalloutPreviewTitle(item))}</span></div>`;
}

export function resolveFavoriteCallout(items: CalloutTypeItem[], id: string) {
    if (!id) return { item: undefined, reason: "none" as const };
    const item = items.find((candidate) => candidate.id === id);
    if (!item) return { item: undefined, reason: "missing" as const };
    if (!item.enabled) return { item: undefined, reason: "disabled" as const };
    return { item, reason: undefined };
}

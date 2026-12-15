"use client";

import React, { useEffect, useRef } from "react";
import { translate, type Dictionary } from "./translate";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "CODE",
  "PRE",
  "SVG",
  "TEXTAREA",
  "IFRAME",
]);

const ATTRS = ["placeholder", "title", "aria-label"] as const;

type Tracked = { orig: string; written: string };

function isSkippedElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute("data-no-translate")) return true;
    if (cur.getAttribute("contenteditable") === "true") return true;
    cur = cur.parentElement;
  }
  return false;
}

/**
 * React-safe client subtree translator for routes that don't wrap every
 * individual string in <T>/useT() (e.g. /dashboard, /landlord, /shop, /pay).
 *
 * - Runs strictly in useEffect so SSR and initial hydration HTML always match.
 * - Mutates Text.nodeValue and UI attributes in-place (never alters DOM structure).
 * - Tracks original English strings in WeakMaps so switching back to English is lossless.
 */
export function AutoTranslateSubtree({
  dict,
  children,
}: {
  dict?: Dictionary;
  children: React.ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const textMapRef = useRef<WeakMap<Text, Tracked>>(new WeakMap());
  const attrMapRef = useRef<WeakMap<Element, Map<string, Tracked>>>(new WeakMap());

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const textMap = textMapRef.current;
    const attrMap = attrMapRef.current;
    let applying = false;

    const processText = (node: Text) => {
      if (isSkippedElement(node.parentElement)) return;
      const current = node.nodeValue ?? "";
      if (!current.trim()) return;

      const prev = textMap.get(node);
      if (!dict) {
        if (prev && current === prev.written && prev.orig !== current) {
          applying = true;
          node.nodeValue = prev.orig;
          applying = false;
        }
        return;
      }

      // If React updated the node's text since we last wrote it, refresh orig.
      const orig = prev && current === prev.written ? prev.orig : current;
      const next = translate(dict, orig);
      if (next !== orig || prev) {
        textMap.set(node, { orig, written: next });
        if (current !== next) {
          applying = true;
          node.nodeValue = next;
          applying = false;
        }
      }
    };

    const processAttrs = (el: Element) => {
      if (isSkippedElement(el)) return;
      let map = attrMap.get(el);
      for (const attr of ATTRS) {
        const current = el.getAttribute(attr);
        if (!current) continue;
        const prev = map?.get(attr);

        if (!dict) {
          if (prev && current === prev.written && prev.orig !== current) {
            applying = true;
            el.setAttribute(attr, prev.orig);
            applying = false;
          }
          continue;
        }

        const orig = prev && current === prev.written ? prev.orig : current;
        const next = translate(dict, orig);
        if (next !== orig || prev) {
          if (!map) {
            map = new Map();
            attrMap.set(el, map);
          }
          map.set(attr, { orig, written: next });
          if (current !== next) {
            applying = true;
            el.setAttribute(attr, next);
            applying = false;
          }
        }
      }
    };

    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        processText(node as Text);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      if (SKIP_TAGS.has(el.tagName) || el.hasAttribute("data-no-translate")) return;
      processAttrs(el);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let cur: Node | null = walker.nextNode();
      while (cur) {
        if (cur.nodeType === Node.TEXT_NODE) {
          processText(cur as Text);
        } else if (cur.nodeType === Node.ELEMENT_NODE) {
          processAttrs(cur as Element);
        }
        cur = walker.nextNode();
      }
    };

    walk(root);

    if (!dict) return;

    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      for (const m of mutations) {
        if (m.type === "characterData" && m.target.nodeType === Node.TEXT_NODE) {
          processText(m.target as Text);
        } else if (m.type === "attributes" && m.target.nodeType === Node.ELEMENT_NODE) {
          processAttrs(m.target as Element);
        } else if (m.type === "childList") {
          for (const added of m.addedNodes) {
            walk(added);
          }
        }
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });

    return () => observer.disconnect();
  }, [dict]);

  return (
    <div ref={rootRef} className="contents">
      {children}
    </div>
  );
}

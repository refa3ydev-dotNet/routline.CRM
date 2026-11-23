import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider';
import React from "react";
import dynamic from "next/dynamic";
import { sanitizeRichText } from "@/components/editor/tiptap-editor";
import { TiptapEditorSkeleton } from "@/components/shared/LoadingSkeleton";

const TiptapEditor = dynamic(
  () => import("@/components/editor/tiptap-editor").then(m => ({ default: m.TiptapEditor })),
  { ssr: false, loading: () => <TiptapEditorSkeleton /> }
);

export interface PropertyRichTextEditorProps {
  value: string | null;
  onChange: (val: string) => void;
}

export function PropertyRichTextEditor({ value, onChange }: PropertyRichTextEditorProps) {
  const { t, dir } = useSettingsLanguage();
  return (
    <TiptapEditor dir={dir} toolbarLabels={{
        bold: t("props.editor.bold"),
        italic: t("props.editor.italic"),
        underline: t("props.editor.underline"),
        strike: t("props.editor.strike"),
        insertLink: t("props.editor.insertLink"),
        enterUrl: t("props.editor.enterUrl"),
        more: t("props.editor.more"),
        textColor: t("props.editor.textColor"),
        highlightColor: t("props.editor.highlightColor"),
        blockquote: t("props.editor.blockquote"),
        bulletList: t("props.editor.bulletList"),
        textAlign: t("props.editor.textAlign"),
        left: t("props.editor.left"),
        center: t("props.editor.center"),
        right: t("props.editor.right"),
        justify: t("props.editor.justify"),
        sans: t("props.editor.sans"),
        serif: t("props.editor.serif"),
        monospace: t("props.editor.monospace"),
      }} colorLabels={{
        simple: t("props.color.simple"),
        advanced: t("props.color.advanced"),
        reset: t("props.color.reset"),
        apply: t("props.color.apply"),
      }}
      content={value || ""}
      placeholder={t("props.richTextDefault")}
      editable
      onChange={(html) => onChange(sanitizeRichText(html))}
    />
  );
}

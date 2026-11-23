"use client";

import { propertyMessage } from '@/components/properties/property-labels';
import { useSettingsLanguage } from "@/components/settings/SettingsLanguageProvider";
import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, BookOpen } from "lucide-react";
import { FORMULA_FUNCTIONS } from "./CreatePropertyConstants";
import { PropertySearchDropdown } from "./PropertySearchDropdown";
import { PropertyFormState } from "./CreatePropertyFormState";
import { api } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type FormulaToken =
  | { type: "text"; value: string }
  | { type: "property"; display: string };

// Map of formula function names (as exposed in FORMULA_FUNCTIONS) to JS implementations.
// Only these identifiers are allowed when evaluating a test formula.
const FORMULA_HELPERS: Record<string, (...args: any[]) => any> = {
  abs: Math.abs,
  sqrt: Math.sqrt,
  power: (a: number, b: number) => Math.pow(a, b),
  round_up: (n: number, p = 0) => {
    const f = Math.pow(10, p);
    return Math.ceil(n * f) / f;
  },
  round_down: (n: number, p = 0) => {
    const f = Math.pow(10, p);
    return Math.floor(n * f) / f;
  },
  round_nearest: (n: number, p = 0) => {
    const f = Math.pow(10, p);
    return Math.round(n * f) / f;
  },
  min: Math.min,
  max: Math.max,
  uppercase: (s: any) => String(s).toUpperCase(),
  lowercase: (s: any) => String(s).toLowerCase(),
  concatenate: (...a: any[]) => a.join(""),
  string_length: (s: any) => String(s).length,
  string_to_number: (s: any) => Number(s),
  number_to_string: (n: any) => String(n),
  starts_with: (s: any, sub: any) => String(s).startsWith(String(sub)),
  contains: (s: any, sub: any) => String(s).includes(String(sub)),
  is_known: (v: any) => v !== null && v !== undefined && v !== "",
  if: (c: any, t: any, f: any) => (c ? t : f),
  euler: () => Math.E,
  year: (d: any) => new Date(d).getFullYear(),
  month: (d: any) => new Date(d).getMonth() + 1,
};

interface FormulaEvalResult {
  ok: boolean;
  value?: any;
  error?: string;
}

// Evaluate the current formula against mock sample property values.
export function evaluateFormula(
  formula: string,
  properties: { id: string; name: string; label?: string; group_name: string }[],
): FormulaEvalResult {
  if (!formula || !formula.trim()) {
    return { ok: false, error: "Formula is empty." };
  }

  // Map each property to a safe variable name P0, P1, ...
  const varMap: Record<string, string> = {};
  const sample: Record<string, any> = {};
  properties.forEach((p, i) => {
    const v = `P${i}`;
    varMap[p.label || p.name] = v;
    // Provide a stable sample numeric value for each property.
    sample[v] = (i + 1) * 10;
  });

  let expr = formula;
  for (const [label, v] of Object.entries(varMap)) {
    expr = expr.split(`[${label}]`).join(v);
  }
  expr = expr.trim();

  // Allow-list validation: only permitted characters/identifiers.
  const allowed = /^[\sA-Za-z0-9_.\+\-\*\/\%\,\(\)\"\']+$/;
  if (!allowed.test(expr)) {
    return { ok: false, error: "Formula contains unsupported characters." };
  }
  // Any unknown identifier (not a helper name, Pn variable, or number) is rejected.
  const identifierRegex = /[A-Za-z_][A-Za-z0-9_]*/g;
  const matches = expr.match(identifierRegex) || [];
  const helperNames = new Set(Object.keys(FORMULA_HELPERS));
  for (const m of matches) {
    if (helperNames.has(m)) continue;
    if (/^P\d+$/.test(m)) continue;
    return { ok: false, error: `Unknown function or variable: "${m}".` };
  }

  try {
    const helperSrc = Object.entries(FORMULA_HELPERS)
      .map(([k, fn]) => `const ${k}=${fn.toString()};`)
      .join("\n");
    const sampleSrc = Object.entries(sample)
      .map(([k, val]) => `const ${k}=${JSON.stringify(val)};`)
      .join("\n");
     
    const fn = new Function(`${helperSrc}\n${sampleSrc}\nreturn (${expr});`);
    const result = fn();
    if (typeof result === "function") {
      return { ok: false, error: "Formula did not evaluate to a value." };
    }
    return { ok: true, value: result };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || "Invalid formula." };
  }
}


interface CalculationEditorProps {
  form: PropertyFormState;
  setForm: React.Dispatch<React.SetStateAction<PropertyFormState>>;
  objectType: string;
}

export function CalculationEditor({ form, setForm, objectType }: CalculationEditorProps) {
  const { dir, t } = useSettingsLanguage();

  // ── Formula toolbar state ──────────────────────────────────────────────────
  const [formulaTokens, setFormulaTokens] = useState<FormulaToken[]>([]);
  const [formulaProperties, setFormulaProperties] = useState<
    { id: string; name: string; label?: string; group_name: string }[]
  >([]);
  const [funcDropdownOpen, setFuncDropdownOpen] = useState(false);
  const [propDropdownOpen, setPropDropdownOpen] = useState(false);
  const [funcSearch, setFuncSearch] = useState("");
  const [propSearch, setPropSearch] = useState("");
  const funcDropdownRef = useRef<HTMLDivElement>(null);
  const propDropdownRef = useRef<HTMLDivElement>(null);
  const funcBtnRef = useRef<HTMLButtonElement>(null);
  const propBtnRef = useRef<HTMLButtonElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);
  const [funcDropdownPos, setFuncDropdownPos] = useState({ top: 0, left: 0 });
  const [propDropdownPos, setPropDropdownPos] = useState({ top: 0, left: 0 });

  // ── Formula guidance / test result state ────────────────────────────────────
  const [guidanceOpen, setGuidanceOpen] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; value?: any; error?: string } | null>(null);

  // ── Number format state ────────────────────────────────────────────────────
  const [calcNumberFormatOpen, setCalcNumberFormatOpen] = useState(false);
  const calcNumberFormatRef = useRef<HTMLDivElement>(null);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const openFuncDropdown = () => {
    if (funcBtnRef.current) {
      const rect = funcBtnRef.current.getBoundingClientRect();
      setFuncDropdownPos({ top: rect.bottom + 4, left: rect.left });
    }
    setFuncDropdownOpen(true);
  };

  const openPropDropdown = () => {
    if (propBtnRef.current) {
      const rect = propBtnRef.current.getBoundingClientRect();
      setPropDropdownPos({ top: rect.bottom + 4, left: rect.left });
    }
    setPropDropdownOpen(true);
  };

  const insertIntoFormula = (text: string) => {
    setFormulaTokens((prev) => {
      const last = prev[prev.length - 1];
      if (last?.type === "text") {
        return [
          ...prev.slice(0, -1),
          { type: "text", value: last.value + " " + text },
        ];
      }
      return [...prev, { type: "text", value: text }];
    });
  };

  const insertProperty = (internalName: string, displayName: string) => {
    setFormulaTokens((prev) => [
      ...prev,
      { type: "property", display: displayName },
    ]);
    setPropDropdownOpen(false);
  };

  const updateTextToken = (index: number, value: string) => {
    setFormulaTokens((prev) => {
      const newTokens = [...prev];
      newTokens[index] = { ...newTokens[index], type: "text", value };
      return newTokens;
    });
  };

  const appendTextToken = (value: string) => {
    setFormulaTokens((prev) => {
      if (value.trim() === "") return prev;
      const newTokens = [...prev];
      const last = newTokens[newTokens.length - 1];
      if (last && last.type === "text") {
        newTokens[newTokens.length - 1] = {
          ...last,
          value: last.value + value,
        };
      } else {
        newTokens.push({ type: "text", value });
      }
      return newTokens;
    });
  };

  const handleFormulaKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setFormulaTokens((prev) => [...prev, { type: "text", value: "" }]);
    } else if (e.key === "Backspace" && e.currentTarget.value === "") {
      setFormulaTokens((prev) => {
        if (prev.length === 0) return prev;
        return prev.slice(0, -1);
      });
    }
  };

  // ── Effects ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!propDropdownOpen) return;
    api
      .get<{ properties: any[] }>("/settings/properties", {
        object_type: encodeURIComponent(objectType),
        limit: 500,
      })
      .then(({ data }) =>
        setFormulaProperties(
          (data?.properties ?? []).filter((p: any) => !p.is_archived)
        )
      )
      .catch(() => {});
  }, [propDropdownOpen, objectType]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        funcDropdownRef.current &&
        !funcDropdownRef.current.contains(e.target as Node)
      ) {
        setFuncDropdownOpen(false);
      }
      if (
        propDropdownRef.current &&
        !propDropdownRef.current.contains(e.target as Node)
      ) {
        setPropDropdownOpen(false);
      }
      if (
        calcNumberFormatRef.current &&
        !calcNumberFormatRef.current.contains(e.target as Node)
      ) {
        setCalcNumberFormatOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Sync formula string to parent form state so handleSubmit can read it
  useEffect(() => {
    const formulaStr = formulaTokens.map(t => t.type === 'property' ? `[${t.display}]` : t.value).join(' ');
    if (form.calc_formula !== formulaStr) {
      setForm(p => ({ ...p, calc_formula: formulaStr || '' }));
    }
  }, [formulaTokens]);

  const isTimeBased = form.calc_property_type !== "custom_equation";

  return (
    <div className="space-y-6">
      {/* Learn more */}
      <p className="text-sm">
        <a
          href="#"
          className="text-status-success underline font-medium"
        >
          {t("props.learnMore")}
        </a>{" "}
        {t("props.calculationLearnMore")}
      </p>

      {/* Calculated property type */}
      <div className="space-y-1">
        <label className="text-sm font-medium">
          {t("props.calculationType")}
        </label>
        <Select dir={dir}
          value={form.calc_property_type}
          onValueChange={(v) =>
            setForm((p) => ({
              ...p,
              calc_property_type: v as any,
            }))
          }
        >
          <SelectTrigger className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="custom_equation">{t("props.customEquation")}</SelectItem>
            <SelectItem value="time_between">{t("props.timeBetween")}</SelectItem>
            <SelectItem value="time_since">{t("props.timeSince")}</SelectItem>
            <SelectItem value="time_until">{t("props.timeUntil")}</SelectItem>
          </SelectContent>
        </Select>
        {isTimeBased && (
          <p className="text-xs text-muted-foreground">
            {t("props.timeBetweenHint")}
          </p>
        )}
      </div>

      {/* Custom equation branch */}
      {form.calc_property_type === "custom_equation" && (
        <div className="space-y-4">
          {/* Output type */}
          <div className="space-y-1">
            <label className="text-sm font-medium">{t("props.outputType")}</label>
            <Select dir={dir}
              value={form.calc_output_type}
              onValueChange={(v) =>
                setForm((p) => ({
                  ...p,
                  calc_output_type: v as any,
                }))
              }
            >
              <SelectTrigger className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="number">{t("props.field.number")}</SelectItem>
                <SelectItem value="boolean">{t("props.boolean")}</SelectItem>
                <SelectItem value="string">{t("props.string")}</SelectItem>
                <SelectItem value="date">{t("currency.historyDate")}</SelectItem>
                <SelectItem value="datetime">{t("props.dateTime")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Date/Datetime info */}
          {["date", "datetime"].includes(form.calc_output_type) && (
            <p className="text-xs text-muted-foreground">
              {t("props.formulaDateHint")}{" "}
              <a href="#" className="text-status-success underline">
                {t("props.convertTimeHint")}
              </a>{" "}
              {t("props.convertTimeSuffix")}
            </p>
          )}

          {/* Number format */}
          {form.calc_output_type === "number" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">{t("props.numberFormat")}</label>
              {(() => {
                const CALC_NUMBER_FORMATS = [
                  {
                    value: "formatted",
                    label: t("props.formattedNumber"),
                    description: t("props.formatAsNumber"),
                  },
                  {
                    value: "unformatted",
                    label: t("props.unformattedNumber"),
                    description: t("props.removeFormatting"),
                  },
                  {
                    value: "currency",
                    label: t("defaults.tab.currency"),
                    description: t("props.formatAsCurrency"),
                  },
                  {
                    value: "percentage",
                    label: t("props.percentage"),
                    description: t("props.formatAsPercentage"),
                  },
                ];
                return (
                  <div className="relative" ref={calcNumberFormatRef}>
                    <button
                      type="button"
                      onClick={() =>
                        setCalcNumberFormatOpen(!calcNumberFormatOpen)
                      }
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm flex justify-between items-center focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <span>
                        {
                          CALC_NUMBER_FORMATS.find(
                            (f) => f.value === form.calc_number_format
                          )?.label
                        }
                      </span>
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-50" />
                    </button>
                    {calcNumberFormatOpen && (
                      <div className="absolute z-[200] w-full border rounded-md bg-background shadow-md mt-1">
                        {CALC_NUMBER_FORMATS.map((opt) => (
                          <div
                            key={opt.value}
                            onClick={() => {
                              setForm((p) => ({
                                ...p,
                                calc_number_format: opt.value,
                              }));
                              setCalcNumberFormatOpen(false);
                            }}
                            className={`px-3 py-2 cursor-pointer hover:bg-muted ${
                              form.calc_number_format === opt.value
                                ? "bg-muted/50"
                                : ""
                            }`}
                          >
                            <p className="text-sm font-medium">{opt.label}</p>
                            <p className="text-xs text-muted-foreground">
                              {opt.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Formula editor */}
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs text-status-success">
              <span className="w-2 h-2 rounded-full bg-status-success inline-block" />
              {t("props.noIssues")}
            </div>
            <div className="border rounded-md">
              {/* Formula display area */}
              <div
                className="p-3 min-h-[80px] flex flex-wrap items-center gap-1 cursor-text"
                onClick={() => formulaInputRef.current?.focus()}
              >
                {formulaTokens.map((token, i) =>
                  token.type === "property" ? (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-full border text-sm font-medium bg-background flex items-center gap-1"
                    >
                      {token.display}
                      <button
                        onClick={() =>
                          setFormulaTokens((prev) =>
                            prev.filter((_, idx) => idx !== i)
                          )
                        }
                        className="text-muted-foreground hover:text-foreground text-xs leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ) : (
                    <input
                      key={i}
                      type="text"
                      value={token.value}
                      onChange={(e) => updateTextToken(i, e.target.value)}
                      className="bg-transparent outline-none text-sm font-mono min-w-[4px]"
                      style={{
                        width: `${Math.max(token.value.length, 1)}ch`,
                      }}
                    />
                  )
                )}
                {/* Always have an editable text area at the end */}
                {(formulaTokens.length === 0 ||
                  formulaTokens[formulaTokens.length - 1].type ===
                    "property") && (
                  <input
                    ref={formulaInputRef}
                    type="text"
                    placeholder={
                      formulaTokens.length === 0 ? t("props.formulaPlaceholder") : ""
                    }
                    onKeyDown={(e) => handleFormulaKeyDown(e)}
                    onChange={(e) => appendTextToken(e.target.value)}
                    className="bg-transparent outline-none text-sm font-mono flex-1 min-w-[60px]"
                  />
                )}
                <span className="ms-auto text-xs text-muted-foreground uppercase font-mono self-start">
                  {form.calc_output_type}
                </span>
              </div>

              {/* Toolbar */}
              <div className="flex justify-between items-center border-t px-3 py-2 text-sm">
                <div className="flex gap-3 items-center">
                  <span className="text-muted-foreground">{t("props.insert")}</span>

                  {/* Functions dropdown */}
                  <div className="relative" ref={funcDropdownRef}>
                    <button
                      ref={funcBtnRef}
                      type="button"
                      className="font-medium hover:underline"
                      onClick={() => {
                        if (funcDropdownOpen) {
                          setFuncDropdownOpen(false);
                        } else {
                          openFuncDropdown();
                          setPropDropdownOpen(false);
                          setFuncSearch("");
                        }
                      }}
                    >
                      {t("props.functionsMenu")}
                    </button>
                    {funcDropdownOpen && (
                      <div
                        style={{
                          position: "fixed",
                          top: funcDropdownPos.top,
                          left: funcDropdownPos.left,
                          zIndex: 9999,
                        }}
                        className="w-72 border rounded-md bg-background shadow-lg"
                      >
                        <div className="p-2 border-b">
                          <input
                            autoFocus
                            placeholder={t("psets.search")}
                            value={funcSearch}
                            onChange={(e) => setFuncSearch(e.target.value)}
                            className="w-full outline-none text-sm px-2 py-1 border rounded-full"
                          />
                        </div>
                        <div className="max-h-64 overflow-y-auto">
                          {FORMULA_FUNCTIONS.filter((f) =>
                            f.name
                              .toLowerCase()
                              .includes(funcSearch.toLowerCase())
                          ).map((f) => (
                            <div
                              key={f.name}
                              onClick={() => {
                                insertIntoFormula(f.name + "()");
                                setFuncDropdownOpen(false);
                              }}
                              className="px-3 py-2 hover:bg-muted cursor-pointer"
                            >
                              <p className="text-sm font-medium">{f.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {t(f.descriptionKey)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Properties dropdown */}
                  <div className="relative" ref={propDropdownRef}>
                    <button
                      ref={propBtnRef}
                      type="button"
                      className="font-medium hover:underline"
                      onClick={() => {
                        if (propDropdownOpen) {
                          setPropDropdownOpen(false);
                        } else {
                          openPropDropdown();
                          setFuncDropdownOpen(false);
                          setPropSearch("");
                        }
                      }}
                    >
                      {t("props.propertiesMenu")}
                    </button>
                    {propDropdownOpen && (
                      <div
                        style={{
                          position: "fixed",
                          top: propDropdownPos.top,
                          left: propDropdownPos.left,
                          zIndex: 9999,
                        }}
                        className="w-72 border rounded-md bg-background shadow-lg"
                      >
                        <div className="p-2 border-b">
                          <input
                            autoFocus
                            placeholder={t("psets.search")}
                            value={propSearch}
                            onChange={(e) => setPropSearch(e.target.value)}
                            className="w-full outline-none text-sm px-2 py-1 border rounded-full"
                          />
                        </div>
                        <div className="max-h-64 overflow-y-auto">
                          {(() => {
                            const grouped = formulaProperties.reduce(
                              (acc, prop) => {
                                const group =
                                  prop.group_name || t("defaultsGeneral.industryOption.other");
                                if (!acc[group]) acc[group] = [];
                                acc[group].push(prop);
                                return acc;
                              },
                              {} as Record<
                                string,
                                typeof formulaProperties
                              >
                            );

                            const entries = Object.entries(grouped).filter(
                              ([group, props]) =>
                                props.some((p) =>
                                  p.name
                                    .toLowerCase()
                                    .includes(propSearch.toLowerCase())
                                )
                            );

                            if (entries.length === 0) {
                              return (
                                <div className="px-3 py-2 text-sm text-muted-foreground">
                                  {t("props.propertiesEmpty")}
                                </div>
                              );
                            }

                            return entries.map(([group, props]) => (
                              <div key={group}>
                                <p className="px-3 py-1 text-sm font-semibold text-foreground border-b">
                                  {group}
                                </p>
                                {props
                                  .filter((p) =>
                                    p.name
                                      .toLowerCase()
                                      .includes(propSearch.toLowerCase())
                                  )
                                  .map((p) => (
                                    <div
                                      key={p.id}
                                      onClick={() =>
                                        insertProperty(
                                          p.name,
                                          p.label || p.name
                                        )
                                      }
                                      className="px-4 py-2 text-sm hover:bg-muted cursor-pointer"
                                    >
                                      {p.label || p.name}
                                    </div>
                                  ))}
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuidanceOpen(true)}
                  className="flex items-center gap-1 text-muted-foreground hover:text-foreground text-xs"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {t("props.formulaGuidance")}
                </button>
              </div>
            </div>
          </div>

          {/* Sample output */}
          <div className="border rounded-md p-3 flex justify-between items-center text-sm">
            <span className="text-muted-foreground">
              {t("props.sampleOutput")}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (propDropdownOpen) {
                    setPropDropdownOpen(false);
                  } else {
                    openPropDropdown();
                    setFuncDropdownOpen(false);
                    setPropSearch("");
                  }
                }}
                className="text-muted-foreground underline text-xs"
              >
                {t("props.showProperties")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const result = evaluateFormula(form.calc_formula, formulaProperties);
                  setTestResult(result);
                  if (result.ok) {
                    toast.success(t("props.formulaValid"));
                  } else {
                    toast.error(result.error || t("props.formulaInvalid"));
                  }
                }}
                className="border rounded px-3 py-1 text-xs"
              >
                {t("props.testFormula")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Time between */}
      {form.calc_property_type === "time_between" && (
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.numberFormatRequired")}
            </label>
            <input
              value="Duration"
              disabled
              className="w-full border rounded-md px-3 py-2 bg-muted text-muted-foreground text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.startDateRequired")}
            </label>
            <PropertySearchDropdown
              value={form.calc_start_date_property}
              onChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_start_date_property: val,
                }))
              }
              placeholder={t("props.propertiesSearch")}
              search={form.calc_start_date_search}
              onSearchChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_start_date_search: val,
                }))
              }
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.endDateRequired")}
            </label>
            <PropertySearchDropdown
              value={form.calc_end_date_property}
              onChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_end_date_property: val,
                }))
              }
              placeholder={t("props.propertiesSearch")}
              search={form.calc_end_date_search}
              onSearchChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_end_date_search: val,
                }))
              }
            />
          </div>
        </div>
      )}

      {/* Time since */}
      {form.calc_property_type === "time_since" && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.startDateRequired")}
            </label>
            <PropertySearchDropdown
              value={form.calc_start_date_property}
              onChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_start_date_property: val,
                }))
              }
              placeholder={t("props.propertiesSearch")}
              search={form.calc_start_date_search}
              onSearchChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_start_date_search: val,
                }))
              }
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.endDate")}
            </label>
            <input
              value="Today's date"
              disabled
              className="w-full border rounded-md px-3 py-2 bg-muted text-muted-foreground text-sm"
            />
          </div>
        </div>
      )}

      {/* Time until */}
      {form.calc_property_type === "time_until" && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.startDate")}
            </label>
            <input
              value="Today's date"
              disabled
              className="w-full border rounded-md px-3 py-2 bg-muted text-muted-foreground text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">
              {t("props.endDateRequired")}
            </label>
            <PropertySearchDropdown
              value={form.calc_end_date_property}
              onChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_end_date_property: val,
                }))
              }
              placeholder={t("props.propertiesSearch")}
              search={form.calc_end_date_search}
              onSearchChange={(val) =>
                setForm((p) => ({
                  ...p,
                  calc_end_date_search: val,
                }))
              }
            />
          </div>
        </div>
      )}

      {/* Test formula result */}
      {testResult && (
        <div
          className={`border rounded-md p-3 text-sm ${
            testResult.ok
              ? "border-status-success/40 bg-status-success/5"
              : "border-destructive/40 bg-destructive/5"
          }`}
        >
          {testResult.ok ? (
            <p>
              <span className="font-medium">{t("props.resultCaption")}</span>{" "}
              <span className="font-mono">{String(testResult.value)}</span>
            </p>
          ) : (
            <p className="text-destructive">{propertyMessage(t, testResult.error)}</p>
          )}
        </div>
      )}

      {/* Formula guidance dialog */}
      <Dialog open={guidanceOpen} onOpenChange={setGuidanceOpen}>
        <DialogContent closeLabel={t("props.close")} dir={dir} className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{t("props.formulaGuidance")}</DialogTitle>
            <DialogDescription>
              {t("props.formulaFunctionsHint")}{" "}
              <code className="font-mono">[Amount]</code>.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[420px] overflow-y-auto space-y-1.5 pe-1">
            {FORMULA_FUNCTIONS.map((f) => (
              <div
                key={f.name}
                className="rounded-md border border-border px-3 py-2"
              >
                <p className="text-sm font-mono font-medium">{f.name}()</p>
                <p className="text-xs text-muted-foreground">{t(f.descriptionKey)}</p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

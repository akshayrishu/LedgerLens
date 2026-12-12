import { GoogleGenAI } from "@google/genai";

export const DEFAULT_CATEGORIES = [
  {
    name: "Electronics",
    description: "Electronic equipment, appliances, monitors, printers, and electrical hardware",
    icon: "Cpu",
    color: "blue",
  },
  {
    name: "Computer Accessories",
    description: "Keyboards, mice, cables, adapters, docking stations, and IT peripherals",
    icon: "Monitor",
    color: "indigo",
  },
  {
    name: "Fruits & Vegetables",
    description: "Fresh produce, fruits, vegetables, and perishable agricultural items",
    icon: "Apple",
    color: "emerald",
  },
  {
    name: "Furniture",
    description: "Office desks, chairs, cabinets, tables, shelving, and wooden fixtures",
    icon: "Armchair",
    color: "amber",
  },
  {
    name: "Raw Materials",
    description: "Industrial inputs, metals, polymers, chemicals, and manufacturing consumables",
    icon: "Layers",
    color: "slate",
  },
  {
    name: "Office Supplies",
    description: "Stationery, printing paper, toner, files, pens, and general office consumables",
    icon: "Paperclip",
    color: "cyan",
  },
  {
    name: "Construction Materials",
    description: "Cement, steel rods, bricks, tiles, paint, plumbing, and building supplies",
    icon: "Hammer",
    color: "orange",
  },
  {
    name: "Medical Supplies",
    description: "Pharmaceuticals, surgical items, diagnostic kits, and healthcare consumables",
    icon: "Stethoscope",
    color: "rose",
  },
  {
    name: "Transportation",
    description: "Freight, logistics, courier, shipping, and goods transport services (GTA)",
    icon: "Truck",
    color: "violet",
  },
  {
    name: "Other",
    description: "Miscellaneous business purchases pending specific classification",
    icon: "Tag",
    color: "slate",
  },
];

interface CategoryCandidate {
  id: string;
  name: string;
  description: string | null;
}

export interface InvoiceSignals {
  supplierName: string;
  gstin: string;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  taxableValue: number | null;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
  totalValue: number | null;
  itemDescriptions: string[];
  hsnCodes: string[];
  rawSearchText: string;
}

export interface SuggestionResult {
  suggestedCategoryId: string | null;
  suggestedCategoryName: string | null;
  suggestionReason: string;
  suggestionConfidence: "HIGH" | "MEDIUM" | "LOW" | null;
  supportingInfo: string[];
}

const DOMAIN_RULES: Array<{
  categoryKeywords: string[];
  signalKeywords: string[];
  hsnPrefixes: string[];
  label: string;
}> = [
  {
    categoryKeywords: ["computer accessories", "peripherals", "it accessories"],
    signalKeywords: [
      "keyboard",
      "mouse",
      "webcam",
      "usb",
      "hdmi",
      "adapter",
      "dongle",
      "headset",
      "pendrive",
      "mousepad",
      "laptop bag",
      "accessories",
    ],
    hsnPrefixes: ["8471", "8473", "8544"],
    label: "computer peripherals and accessories",
  },
  {
    categoryKeywords: ["electronics", "electrical", "it hardware"],
    signalKeywords: [
      "monitor",
      "laptop",
      "desktop",
      "printer",
      "scanner",
      "server",
      "router",
      "switch",
      "ups",
      "battery",
      "led",
      "television",
      "electronics",
      "semiconductor",
      "circuit",
      "inverter",
      "air conditioner",
    ],
    hsnPrefixes: ["8471", "8504", "8517", "8528", "8536", "8541", "8542"],
    label: "electronic equipment and hardware",
  },
  {
    categoryKeywords: ["fruits & vegetables", "fruits", "vegetables", "produce", "agricultural"],
    signalKeywords: [
      "fruit",
      "fruits",
      "vegetable",
      "vegetables",
      "tomato",
      "potato",
      "onion",
      "apple",
      "banana",
      "mango",
      "mango",
      "spinach",
      "produce",
      "fresh farm",
      "horticulture",
      "agro",
      "grain",
      "rice",
      "wheat",
    ],
    hsnPrefixes: ["07", "08", "10", "12"],
    label: "fruits, vegetables, or agricultural produce",
  },
  {
    categoryKeywords: ["furniture", "fixtures"],
    signalKeywords: [
      "chair",
      "desk",
      "table",
      "sofa",
      "cabinet",
      "almirah",
      "cupboard",
      "rack",
      "shelving",
      "workstation",
      "furniture",
      "wooden",
      "ergonomic",
    ],
    hsnPrefixes: ["9401", "9403", "9404"],
    label: "office or commercial furniture",
  },
  {
    categoryKeywords: ["office supplies", "stationery"],
    signalKeywords: [
      "stationery",
      "paper",
      "a4",
      "toner",
      "cartridge",
      "pen",
      "notebook",
      "folder",
      "binder",
      "stapler",
      "envelope",
      "marker",
      "office supply",
      "office supplies",
    ],
    hsnPrefixes: ["4802", "4820", "3215", "9608"],
    label: "stationery and office consumables",
  },
  {
    categoryKeywords: ["construction", "building"],
    signalKeywords: [
      "cement",
      "steel",
      "tmt",
      "brick",
      "sand",
      "gravel",
      "tile",
      "tiles",
      "paint",
      "primer",
      "pipe",
      "plumbing",
      "plywood",
      "timber",
      "concrete",
      "construction",
    ],
    hsnPrefixes: ["2523", "7213", "7214", "6810", "6907", "3208", "3917"],
    label: "construction and building materials",
  },
  {
    categoryKeywords: ["medical", "pharma", "healthcare"],
    signalKeywords: [
      "medicine",
      "pharma",
      "pharmaceutical",
      "tablet",
      "capsule",
      "syringe",
      "surgical",
      "bandage",
      "sanitizer",
      "diagnostic",
      "glove",
      "mask",
      "medical",
      "hospital",
    ],
    hsnPrefixes: ["3003", "3004", "3005", "9018"],
    label: "medical or pharmaceutical supplies",
  },
  {
    categoryKeywords: ["transportation", "logistics", "freight"],
    signalKeywords: [
      "freight",
      "logistics",
      "transport",
      "courier",
      "shipping",
      "delivery",
      "cargo",
      "haulage",
      "gta",
      "consignment",
    ],
    hsnPrefixes: ["9965", "9967", "9968"],
    label: "freight, courier, or transportation services",
  },
  {
    categoryKeywords: ["raw materials", "industrial"],
    signalKeywords: [
      "raw material",
      "ingot",
      "polymer",
      "resin",
      "granule",
      "sheet metal",
      "alloy",
      "chemical",
      "solvent",
      "yarn",
      "fabric",
      "packaging roll",
    ],
    hsnPrefixes: ["3901", "3902", "7208", "7601", "28", "29"],
    label: "industrial raw materials",
  },
];

export function extractInvoiceSignals(upload: {
  fileName: string;
  metadata?: string | null;
  extractedData?: any;
}): InvoiceSignals {
  const dataArr = Array.isArray(upload.extractedData)
    ? upload.extractedData
    : upload.extractedData
    ? [upload.extractedData]
    : [];

  const primary = dataArr[0] || {};
  const supplierName = String(primary.supplierName || "Unknown Supplier").trim();
  const gstin = String(primary.gstin || "").trim().toUpperCase();
  const invoiceNumber = primary.invoiceNumber ? String(primary.invoiceNumber).trim() : null;
  const invoiceDate = primary.invoiceDate ? String(primary.invoiceDate).trim() : null;

  const taxableValue =
    typeof primary.taxableValue === "number" ? primary.taxableValue : null;
  const cgst = typeof primary.cgst === "number" ? primary.cgst : null;
  const sgst = typeof primary.sgst === "number" ? primary.sgst : null;
  const igst = typeof primary.igst === "number" ? primary.igst : null;
  const totalValue =
    typeof primary.totalValue === "number" ? primary.totalValue : null;

  const itemDescriptions: string[] = [];
  const hsnCodes = new Set<string>();

  for (const rec of dataArr) {
    if (Array.isArray(rec.items)) {
      for (const itm of rec.items) {
        const desc = itm?.description || itm?.name || itm?.itemName || itm?.desc;
        if (desc && typeof desc === "string") itemDescriptions.push(desc.trim());
        const hsn = itm?.hsn || itm?.hsnCode || itm?.sac;
        if (hsn) hsnCodes.add(String(hsn).trim());
      }
    }
    if (rec.description && typeof rec.description === "string") {
      itemDescriptions.push(rec.description.trim());
    }
    if (rec.hsn || rec.hsnCode || rec.sac) {
      hsnCodes.add(String(rec.hsn || rec.hsnCode || rec.sac).trim());
    }
  }

  // Also scan metadata / fileName for explicit HSN/SAC codes (e.g. HSN 8471)
  const combinedMeta = `${upload.fileName || ""} ${upload.metadata || ""} ${supplierName}`;
  const hsnMatches = combinedMeta.match(/\b(?:HSN|SAC)[:\s#-]*([0-9]{4,8})\b/gi);
  if (hsnMatches) {
    for (const m of hsnMatches) {
      const code = m.replace(/[^0-9]/g, "");
      if (code.length >= 4) hsnCodes.add(code);
    }
  }

  const rawSearchText = [
    upload.fileName || "",
    upload.metadata || "",
    supplierName,
    ...itemDescriptions,
    ...Array.from(hsnCodes),
  ]
    .join(" ")
    .toLowerCase();

  return {
    supplierName,
    gstin,
    invoiceNumber,
    invoiceDate,
    taxableValue,
    cgst,
    sgst,
    igst,
    totalValue,
    itemDescriptions,
    hsnCodes: Array.from(hsnCodes),
    rawSearchText,
  };
}

export async function suggestInvoiceCategory(params: {
  upload: {
    fileName: string;
    metadata?: string | null;
    extractedData?: any;
  };
  activeCategories: CategoryCandidate[];
  priorSupplierCategory?: { categoryId: string; categoryName: string } | null;
}): Promise<SuggestionResult> {
  const { upload, activeCategories, priorSupplierCategory } = params;

  if (!activeCategories || activeCategories.length === 0) {
    return {
      suggestedCategoryId: null,
      suggestedCategoryName: null,
      suggestionReason:
        "No active categories exist for this client. Create a category to enable suggestions.",
      suggestionConfidence: null,
      supportingInfo: [],
    };
  }

  const signals = extractInvoiceSignals(upload);
  const supportingInfo: string[] = [];

  if (signals.itemDescriptions.length > 0) {
    supportingInfo.push(`Items: ${signals.itemDescriptions.slice(0, 3).join(", ")}`);
  }
  if (signals.hsnCodes.length > 0) {
    supportingInfo.push(`HSN/SAC: ${signals.hsnCodes.join(", ")}`);
  }
  if (signals.supplierName && signals.supplierName !== "Unknown Supplier") {
    supportingInfo.push(`Supplier: ${signals.supplierName}`);
  }

  // Score each active category deterministically
  const scores = new Map<
    string,
    { category: CategoryCandidate; score: number; reasons: string[] }
  >();

  for (const cat of activeCategories) {
    scores.set(cat.id, { category: cat, score: 0, reasons: [] });
  }

  // 1. Domain rule matching (keywords + HSN/SAC)
  for (const rule of DOMAIN_RULES) {
    const matchingCats = activeCategories.filter((c) => {
      const lowerName = c.name.toLowerCase();
      return rule.categoryKeywords.some((ck) => lowerName.includes(ck));
    });

    if (matchingCats.length === 0) continue;

    const matchedKeywords = rule.signalKeywords.filter((kw) =>
      signals.rawSearchText.includes(kw)
    );
    const matchedHsn = signals.hsnCodes.filter((code) =>
      rule.hsnPrefixes.some((pref) => code.startsWith(pref))
    );

    if (matchedKeywords.length > 0 || matchedHsn.length > 0) {
      for (const cat of matchingCats) {
        const entry = scores.get(cat.id)!;
        entry.score += matchedKeywords.length * 3 + matchedHsn.length * 4;
        if (matchedKeywords.length > 0) {
          entry.reasons.push(
            `Detected ${rule.label} keywords (${matchedKeywords.slice(0, 3).join(", ")})`
          );
        }
        if (matchedHsn.length > 0) {
          entry.reasons.push(`Matched HSN/SAC code ${matchedHsn.join(", ")}`);
        }
      }
    }
  }

  // 2. Direct token overlap with custom category name / description
  for (const cat of activeCategories) {
    if (cat.name.toLowerCase() === "other") continue;
    const tokens = `${cat.name} ${cat.description || ""}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4 && !["items", "supplies", "materials", "other", "general", "products"].includes(t));

    const matchedTokens = Array.from(new Set(tokens)).filter((t) =>
      signals.rawSearchText.includes(t)
    );
    if (matchedTokens.length > 0) {
      const entry = scores.get(cat.id)!;
      entry.score += matchedTokens.length * 2;
      entry.reasons.push(
        `Matched category terms (${matchedTokens.slice(0, 3).join(", ")})`
      );
    }
  }

  // 3. Prior confirmed classification for same supplier
  if (priorSupplierCategory && scores.has(priorSupplierCategory.categoryId)) {
    const entry = scores.get(priorSupplierCategory.categoryId)!;
    entry.score += 3;
    entry.reasons.push(
      `Consistent with prior confirmed classification for ${signals.supplierName}`
    );
  }

  const ranked = Array.from(scores.values())
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length > 0) {
    const top = ranked[0];
    const second = ranked[1];

    // Guard against ambiguous multi-category ties
    if (second && second.score === top.score && top.score < 6) {
      return {
        suggestedCategoryId: null,
        suggestedCategoryName: null,
        suggestionReason: `No reliable category suggestion available. Invoice signals match multiple unrelated categories (${top.category.name}, ${second.category.name}) and require CA review.`,
        suggestionConfidence: null,
        supportingInfo,
      };
    }

    const confidence: "HIGH" | "MEDIUM" | "LOW" =
      top.score >= 6 ? "HIGH" : top.score >= 3 ? "MEDIUM" : "LOW";

    return {
      suggestedCategoryId: top.category.id,
      suggestedCategoryName: top.category.name,
      suggestionReason: `${top.reasons.join("; ")}.`,
      suggestionConfidence: confidence,
      supportingInfo,
    };
  }

  // 4. Optional Gemini fallback ONLY if GEMINI_API_KEY is configured and invoice has meaningful text
  if (
    process.env.GEMINI_API_KEY &&
    (signals.itemDescriptions.length > 0 ||
      signals.hsnCodes.length > 0 ||
      (signals.supplierName && signals.supplierName !== "Unknown Supplier"))
  ) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const catList = activeCategories
        .map((c) => `- ${c.name}${c.description ? `: ${c.description}` : ""}`)
        .join("\n");

      const prompt = `You are assisting a Chartered Accountant categorize a purchase invoice.
ONLY choose from the client's existing categories below, or respond "NONE" if the available invoice information is insufficient or ambiguous. Never invent facts.

Existing Categories:
${catList}

Available Invoice Information:
- File Name: ${upload.fileName}
- Supplier: ${signals.supplierName}
- Metadata: ${upload.metadata || "N/A"}
- Extracted Items: ${signals.itemDescriptions.join(", ") || "Not extracted"}
- HSN/SAC: ${signals.hsnCodes.join(", ") || "Not extracted"}

Respond strictly in JSON:
{"categoryName": "<exact category name or NONE>", "reason": "<1 concise sentence based only on provided info>", "confidence": "HIGH" | "MEDIUM" | "LOW" | null}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const raw = response.text?.trim() || "";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.categoryName && parsed.categoryName !== "NONE") {
          const matchedCat = activeCategories.find(
            (c) => c.name.toLowerCase() === String(parsed.categoryName).trim().toLowerCase()
          );
          if (matchedCat) {
            return {
              suggestedCategoryId: matchedCat.id,
              suggestedCategoryName: matchedCat.name,
              suggestionReason:
                parsed.reason ||
                `Suggested ${matchedCat.name} based on available invoice details.`,
              suggestionConfidence:
                parsed.confidence === "HIGH" || parsed.confidence === "MEDIUM"
                  ? parsed.confidence
                  : "LOW",
              supportingInfo,
            };
          }
        }
      }
    } catch (aiErr) {
      console.warn("Optional Gemini categorization skipped:", aiErr);
    }
  }

  return {
    suggestedCategoryId: null,
    suggestedCategoryName: null,
    suggestionReason:
      "No reliable category suggestion available. Extracted invoice lacks sufficient product, HSN/SAC, or supplier category signals.",
    suggestionConfidence: null,
    supportingInfo,
  };
}

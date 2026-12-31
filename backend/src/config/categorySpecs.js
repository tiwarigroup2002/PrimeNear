const ApiError = require('../utils/ApiError');

/**
 * Built-in category presets keyed by keyword match against category name.
 * Admin-configured `category.specConfig` overrides any preset field cleanly.
 */
const PRESETS = [
  {
    match: /footwear|shoe|sandal|slipper|sneaker|boot|heel|loafer|chappal/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Size (UK / India)',
      sizePresets: ['4', '5', '6', '7', '8', '9', '10', '11', '12'],
      colorRequired: true,
      colorLabel: 'Colour',
      colorPresets: ['Black', 'Brown', 'Tan', 'White', 'Blue', 'Grey', 'Red'],
      sizeGuideType: 'footwear',
      fields: [
        { key: 'material', label: 'Upper Material', type: 'select', required: true, options: ['Genuine Leather', 'Synthetic Leather', 'Mesh', 'Canvas', 'Rubber', 'Suede', 'EVA', 'Other'] },
        { key: 'brand', label: 'Brand', type: 'text', required: false, placeholder: 'e.g. Bata, Campus, Handcrafted' },
        { key: 'soleType', label: 'Sole Material', type: 'select', required: false, options: ['TPR', 'Rubber', 'EVA', 'PU', 'Leather', 'PVC'] },
        { key: 'occasion', label: 'Occasion', type: 'select', required: false, options: ['Casual', 'Formal', 'Sports', 'Ethnic', 'Party'] },
      ],
    },
  },
  {
    match: /fashion|cloth|apparel|garment|shirt|t-shirt|tee|jean|dress|kurti|saree|ethnic|jacket|wear/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Size',
      sizePresets: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Free Size', '28', '30', '32', '34', '36', '38'],
      colorRequired: true,
      colorLabel: 'Colour',
      colorPresets: ['Black', 'White', 'Navy', 'Blue', 'Red', 'Green', 'Pink', 'Grey', 'Beige', 'Yellow'],
      sizeGuideType: 'apparel',
      fields: [
        { key: 'fabric', label: 'Fabric / Material', type: 'select', required: true, options: ['Cotton', 'Cotton Blend', 'Polyester', 'Denim', 'Linen', 'Silk', 'Rayon', 'Wool', 'Other'] },
        { key: 'fitType', label: 'Fit Type', type: 'select', required: false, options: ['Regular Fit', 'Slim Fit', 'Relaxed Fit', 'Oversized', 'Tailored'] },
        { key: 'brand', label: 'Brand', type: 'text', required: false, placeholder: 'e.g. Levi’s, Local Boutique' },
        { key: 'care', label: 'Wash Care', type: 'select', required: false, options: ['Machine Wash', 'Hand Wash Only', 'Dry Clean Only'] },
      ],
    },
  },
  {
    match: /grocery|food|snack|staple|beverage|dairy|bakery|kirana|sweet|fruit|vegetable|spice/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Pack Size / Net Weight',
      sizePresets: ['100g', '250g', '500g', '1kg', '2kg', '5kg', '10kg', '200ml', '500ml', '1L', '1 Pack'],
      colorRequired: false,
      colorLabel: 'Flavour / Variant',
      colorPresets: ['Classic', 'Salted', 'Masala', 'Spicy', 'Sugar Free'],
      sizeGuideType: null,
      fields: [
        { key: 'dietary', label: 'Dietary Preference', type: 'select', required: true, options: ['Veg', 'Non-Veg', 'Vegan', 'Eggless', 'Not Applicable'] },
        { key: 'brand', label: 'Brand', type: 'text', required: false, placeholder: 'e.g. Fortune, Aashirvaad' },
        { key: 'shelfLife', label: 'Shelf Life', type: 'text', required: false, placeholder: 'e.g. 6 Months' },
      ],
    },
  },
  {
    match: /electronic|mobile|phone|laptop|computer|audio|gadget|appliance|tv|camera/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Variant / Capacity / Model',
      sizePresets: ['Standard', '32GB', '64GB', '128GB', '256GB', '512GB', '1m', '2m'],
      colorRequired: true,
      colorLabel: 'Colour / Finish',
      colorPresets: ['Black', 'White', 'Silver', 'Blue', 'Space Grey', 'Gold'],
      sizeGuideType: null,
      fields: [
        { key: 'brand', label: 'Brand', type: 'text', required: true, placeholder: 'e.g. Samsung, boAt, Sony' },
        { key: 'warranty', label: 'Warranty', type: 'select', required: true, options: ['No Warranty', '3 Months', '6 Months', '1 Year', '2 Years', 'Brand Warranty'] },
        { key: 'model', label: 'Model / Compatibility', type: 'text', required: false, placeholder: 'e.g. USB-C / Universal' },
      ],
    },
  },
  {
    match: /beauty|cosmetic|personal care|skin|hair|groom|makeup|perfume|fragrance/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Net Volume / Weight',
      sizePresets: ['30ml', '50ml', '100ml', '200ml', '500ml', '50g', '100g', '250g'],
      colorRequired: false,
      colorLabel: 'Shade / Fragrance',
      colorPresets: ['Natural', 'Light', 'Medium', 'Rose', 'Aloe Vera', 'Classic'],
      sizeGuideType: null,
      fields: [
        { key: 'brand', label: 'Brand', type: 'text', required: true, placeholder: 'e.g. Lakme, Nivea, Mamaearth' },
        { key: 'suitableFor', label: 'Suitable For', type: 'select', required: false, options: ['All Skin Types', 'Oily Skin', 'Dry Skin', 'Sensitive Skin', 'All Hair Types'] },
        { key: 'shelfLife', label: 'Shelf Life', type: 'text', required: false, placeholder: 'e.g. 24 Months' },
      ],
    },
  },
  {
    match: /home|furniture|kitchen|decor|bed|bath|utensil|mattress|curtain/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Size / Capacity / Dimensions',
      sizePresets: ['Small', 'Medium', 'Large', 'Single', 'Double', 'Queen', 'King', '500ml', '1L', '2L'],
      colorRequired: true,
      colorLabel: 'Colour / Finish',
      colorPresets: ['Natural Wood', 'Walnut', 'White', 'Black', 'Grey', 'Silver', 'Brown'],
      sizeGuideType: null,
      fields: [
        { key: 'material', label: 'Material', type: 'select', required: true, options: ['Solid Wood', 'Engineered Wood', 'Stainless Steel', 'Plastic', 'Glass', 'Cotton', 'Ceramic', 'Metal', 'Other'] },
        { key: 'dimensions', label: 'Dimensions', type: 'text', required: false, placeholder: 'e.g. 180 x 90 x 75 cm' },
        { key: 'warranty', label: 'Warranty', type: 'text', required: false, placeholder: 'e.g. 1 Year' },
      ],
    },
  },
  {
    match: /jewel|watch|bag|luggage|wallet|belt|eyewear|sunglass|accessor/i,
    spec: {
      sizeRequired: true,
      sizeLabel: 'Size / Dial / Length',
      sizePresets: ['Free Size', '6', '7', '8', '2.4', '2.6', '2.8', '38mm', '40mm', '42mm', '44mm'],
      colorRequired: true,
      colorLabel: 'Finish / Colour',
      colorPresets: ['Gold', 'Silver', 'Rose Gold', 'Black', 'Brown', 'Blue'],
      sizeGuideType: null,
      fields: [
        { key: 'material', label: 'Material', type: 'select', required: true, options: ['Gold Plated', 'Sterling Silver', 'Stainless Steel', 'Brass', 'Alloy', 'Genuine Leather', 'Faux Leather', 'Other'] },
        { key: 'occasion', label: 'Occasion', type: 'select', required: false, options: ['Daily Wear', 'Festive', 'Wedding', 'Formal', 'Casual'] },
      ],
    },
  },
];

const DEFAULT_SPEC = {
  sizeRequired: false,
  sizeLabel: 'Size / Pack / Variant',
  sizePresets: ['Standard', 'Small', 'Medium', 'Large'],
  colorRequired: false,
  colorLabel: 'Colour / Option',
  colorPresets: [],
  sizeGuideType: null,
  fields: [
    { key: 'brand', label: 'Brand', type: 'text', required: false, placeholder: 'Optional' },
    { key: 'material', label: 'Material / Type', type: 'text', required: false, placeholder: 'Optional' },
  ],
};

function resolveCategorySpec(category) {
  const name = typeof category === 'string' ? category : (category?.name || '');
  const matched = PRESETS.find((p) => p.match.test(name))?.spec || DEFAULT_SPEC;
  const custom = category && typeof category === 'object' ? category.specConfig : null;
  if (!custom) return matched;
  return {
    sizeRequired: custom.sizeRequired !== undefined ? Boolean(custom.sizeRequired) : matched.sizeRequired,
    sizeLabel: custom.sizeLabel || matched.sizeLabel,
    sizePresets: Array.isArray(custom.sizePresets) && custom.sizePresets.length ? custom.sizePresets : matched.sizePresets,
    colorRequired: custom.colorRequired !== undefined ? Boolean(custom.colorRequired) : matched.colorRequired,
    colorLabel: custom.colorLabel || matched.colorLabel,
    colorPresets: Array.isArray(custom.colorPresets) && custom.colorPresets.length ? custom.colorPresets : matched.colorPresets,
    sizeGuideType: custom.sizeGuideType !== undefined ? custom.sizeGuideType : matched.sizeGuideType,
    fields: Array.isArray(custom.fields) && custom.fields.length ? custom.fields : matched.fields,
  };
}

function normalizeAttributes(raw) {
  if (!raw) return {};
  if (raw instanceof Map) return Object.fromEntries(raw.entries());
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      throw ApiError.badRequest('Product specifications must be valid JSON');
    }
  }
  return typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function cleanAttributesMap(spec, raw) {
  const obj = normalizeAttributes(raw);
  const out = {};
  const allowed = new Map((spec.fields || []).map((f) => [f.key, f]));
  for (const [k, v] of Object.entries(obj)) {
    const val = String(v ?? '').trim().slice(0, 120);
    if (val && (allowed.has(k) || /^[a-zA-Z0-9_-]{1,40}$/.test(k))) out[k] = val;
  }
  return out;
}

function findMissingRequirements(category, product) {
  const spec = resolveCategorySpec(category);
  const missing = [];
  const variants = product?.variants || [];
  const attrs = normalizeAttributes(product?.attributes);

  if (spec.sizeRequired) {
    if (!variants.length || variants.some((v) => !String(v.size || '').trim())) {
      missing.push(spec.sizeLabel);
    }
  }
  if (spec.colorRequired) {
    if (!variants.length || variants.some((v) => !String(v.color || '').trim())) {
      missing.push(spec.colorLabel);
    }
  }
  for (const f of spec.fields || []) {
    if (f.required && !String(attrs[f.key] ?? '').trim()) {
      missing.push(f.label);
    }
  }
  return missing;
}

function validateCategoryRequirements(category, { variants = [], attributes = {} } = {}) {
  const spec = resolveCategorySpec(category);
  const catName = category?.name || 'this category';
  if (spec.sizeRequired) {
    if (!variants.length) {
      throw ApiError.badRequest(`${spec.sizeLabel} is required for ${catName} products. Add at least one option.`);
    }
    const missingSize = variants.find((v) => !String(v.size || '').trim());
    if (missingSize) {
      throw ApiError.badRequest(`Every variant in ${catName} must include ${spec.sizeLabel}.`);
    }
  }
  if (spec.colorRequired) {
    if (!variants.length) {
      throw ApiError.badRequest(`${spec.colorLabel} is required for ${catName} products. Add at least one option.`);
    }
    const missingColor = variants.find((v) => !String(v.color || '').trim());
    if (missingColor) {
      throw ApiError.badRequest(`Every variant in ${catName} must include ${spec.colorLabel}.`);
    }
  }
  const attrs = normalizeAttributes(attributes);
  for (const f of spec.fields || []) {
    if (f.required && !String(attrs[f.key] ?? '').trim()) {
      throw ApiError.badRequest(`${f.label} is required for ${catName} products.`);
    }
  }
}

module.exports = {
  resolveCategorySpec,
  normalizeAttributes,
  cleanAttributesMap,
  findMissingRequirements,
  validateCategoryRequirements,
};

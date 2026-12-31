const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { parse } = require('csv-parse/sync');
const config = require('../../config');
const ApiError = require('../../utils/ApiError');
const { ok, created } = require('../../utils/respond');
const { getPagination, paginated, searchRegex, escapeRegex } = require('../../utils/pagination');
const { fileUrl } = require('../../middleware/upload');
const { Product, Category, SubCategory, Counter, Customer, Notification, StockMovement } = require('../../models');
const { getSettings } = require('../../services/settings.service');
const {
  resolveCategorySpec,
  cleanAttributesMap,
  findMissingRequirements,
  validateCategoryRequirements,
} = require('../../config/categorySpecs');

const MAX_IMAGES = 6;
const MAX_VIDEOS = 2;

async function findProduct(req) {
  const product = await Product.findOne({ _id: req.params.productId, sellerId: req.sellerId, isDeleted: false });
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

async function validateCatalog({ categoryId, subCategoryId, gstRate }) {
  let cat = null;
  if (categoryId) {
    cat = await Category.findOne({ _id: categoryId, isActive: true });
    if (!cat) throw ApiError.badRequest('Select a valid category');
    if (subCategoryId && !(await SubCategory.exists({ _id: subCategoryId, categoryId, isActive: true }))) {
      throw ApiError.badRequest('Sub-category does not belong to the selected category');
    }
  }
  if (gstRate !== undefined) {
    const slabs = (await getSettings()).gstSettings.slabs.map((s) => s.percentage);
    if (!slabs.includes(Number(gstRate))) throw ApiError.badRequest(`GST rate must be one of: ${slabs.join(', ')}%`);
  }
  return cat;
}

/** SKU like BHAG-FOO-0007 (shop prefix, category prefix, running number per shop). */
async function nextSku(seller, categoryId) {
  const cat = await Category.findById(categoryId).select('name');
  const clean = (s, n) => (s || 'X').replace(/[^A-Za-z0-9]/g, '').slice(0, n).toUpperCase() || 'X';
  const counter = await Counter.findOneAndUpdate({ _id: `SKU-${seller._id}` }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return `${clean(seller.shopName, 4)}-${clean(cat?.name, 3)}-${String(counter.seq).padStart(4, '0')}`;
}

function removeFiles(urls) {
  urls.filter((u) => u?.startsWith('/uploads/products/')).forEach((u) => fs.rm(path.join(config.uploadDir, u.replace('/uploads/', '')), { force: true }, () => {}));
}

/** URLs of files uploaded in a multipart field ("images" or "videos"). */
function uploaded(req, field) {
  return (req.files?.[field] || []).map((f) => fileUrl('products', f.filename));
}

/** Keeps the listed existing files (JSON array; all when not sent), deletes the rest, appends new uploads. */
function mergeMedia(current, keepJson, added, max) {
  if (keepJson === undefined && !added.length) return current;
  const keep = keepJson !== undefined ? JSON.parse(keepJson || '[]').filter((u) => current.includes(u)) : current;
  removeFiles(current.filter((u) => !keep.includes(u)));
  const next = [...keep, ...added];
  removeFiles(next.slice(max));
  return next.slice(0, max);
}

/** POST /categories/:categoryId/subcategories { name } - a seller adds a sub-category (shared with all shops) */
async function addSubCategory(req, res) {
  const cat = await Category.findOne({ _id: req.params.categoryId, isActive: true });
  if (!cat) throw ApiError.notFound('Category not found');
  const name = req.body.name.trim().replace(/\s+/g, ' ');
  const existing = await SubCategory.findOne({ categoryId: cat._id, name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (existing) {
    if (!existing.isActive) throw ApiError.badRequest(`"${existing.name}" was turned off by the admin`);
    return ok(res, existing, `"${existing.name}" already exists and is selected`);
  }
  const sub = await SubCategory.create({ categoryId: cat._id, name, createdBySellerId: req.sellerId });
  return created(res, sub, 'Sub-category added');
}

/** Tells linked customers about a new product (spec: users are notified only for new products). */
async function announceNewProduct(seller, product) {
  const userIds = await Customer.distinct('userId', { sellerId: seller._id });
  if (!userIds.length) return;
  await Notification.insertMany(
    userIds.map((id) => ({
      recipientType: 'User',
      recipientId: id,
      title: `🆕 New product: ${product.name} ₹${product.finalPrice}`,
      message: `From ${seller.shopName}`,
      type: 'NewProduct',
      link: `/products/${product._id}`,
      data: { productId: product._id, sellerId: seller._id },
    }))
  );
}

async function list(req, res) {
  const p = getPagination(req.query);
  const filter = { sellerId: req.sellerId, isDeleted: false };
  const { search, status, category } = req.query;
  if (search) {
    const rx = searchRegex(search);
    filter.$or = [{ name: rx }, { sku: rx }, { barcode: search.trim() }];
  }
  if (category) filter.categoryId = category;
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;
  if (status === 'outOfStock') filter.stock = { $lte: 0 };
  if (status === 'lowStock') filter.$expr = { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', '$lowStockThreshold'] }] };
  const sort = { name: { name: 1 }, stock: { stock: 1 }, price: { finalPrice: 1 }, sales: { soldCount: -1 } }[req.query.sortBy] || { createdAt: -1 };
  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(p.skip).limit(p.limit).populate('categoryId', 'name specConfig').populate('subCategoryId', 'name'),
    Product.countDocuments(filter),
  ]);
  const enriched = items.map((doc) => {
    const o = doc.toJSON();
    o.missingRequirements = findMissingRequirements(doc.categoryId, o);
    return o;
  });
  return ok(res, paginated(enriched, total, p));
}

/** GET /products/search?q= - quick lookup for billing (name, SKU or barcode) */
async function quickSearch(req, res) {
  const q = String(req.query.q || '').trim();
  const filter = { sellerId: req.sellerId, isDeleted: false, isActive: true };
  if (q) filter.$or = [{ sku: new RegExp(`^${escapeRegex(q)}$`, 'i') }, { barcode: q }, { name: searchRegex(q) }];
  const items = await Product.find(filter).sort({ soldCount: -1 }).limit(15).select('name sku barcode sellingPrice gstRate gstAmount finalPrice stock images variants');
  return ok(res, items);
}

async function getOne(req, res) {
  const product = await findProduct(req);
  await product.populate([{ path: 'categoryId', select: 'name specConfig' }, { path: 'subCategoryId', select: 'name' }]);
  const movements = await StockMovement.find({ productId: product._id }).sort({ createdAt: -1 }).limit(20);
  const categorySpec = resolveCategorySpec(product.categoryId);
  return ok(res, { product, movements, categorySpec });
}

const MAX_VARIANTS = 100;
const MAX_VARIANT_IMAGES = 6;
const comboKey = (v) => `${String(v.color || '').trim().toLowerCase()}|${String(v.size || '').trim().toLowerCase()}`;

/**
 * Reads the `variants` JSON sent by the product form and merges it into the product.
 * [{ _id?, color, size, sellingPrice, mrp, sku, isActive, stock (new variants only), images (kept photos) }]
 * Existing variants keep their stock (changed only through stock adjustments); new ones start
 * with the given opening stock. Photos of removed variants are deleted.
 */
function applyVariants(product, json) {
  let rows;
  try {
    rows = JSON.parse(json || '[]');
  } catch {
    throw ApiError.badRequest('Variants are not valid');
  }
  if (!Array.isArray(rows)) throw ApiError.badRequest('Variants are not valid');
  if (rows.length > MAX_VARIANTS) throw ApiError.badRequest(`Maximum ${MAX_VARIANTS} colour / size combinations`);
  const seen = new Set();
  const next = rows.map((r, i) => {
    const color = String(r.color || '').trim().slice(0, 40);
    const size = String(r.size || '').trim().slice(0, 40);
    if (!color && !size) throw ApiError.badRequest(`Variant ${i + 1}: enter a colour or a size`);
    const key = comboKey({ color, size });
    if (seen.has(key)) throw ApiError.badRequest(`"${[color, size].filter(Boolean).join(' / ')}" is added twice`);
    seen.add(key);
    const sellingPrice = Number(r.sellingPrice);
    if (!(sellingPrice >= 0) || r.sellingPrice === '' || r.sellingPrice === null) throw ApiError.badRequest(`Enter a price for ${[color, size].filter(Boolean).join(' / ')}`);
    const mrp = r.mrp === '' || r.mrp === null || r.mrp === undefined ? undefined : Number(r.mrp);
    if (mrp !== undefined && mrp < sellingPrice) throw ApiError.badRequest(`MRP of ${[color, size].filter(Boolean).join(' / ')} cannot be less than its price`);
    const existing = r._id ? product.variants?.id(r._id) : null;
    const keep = existing ? (Array.isArray(r.images) ? r.images.filter((u) => existing.images.includes(u)) : existing.images) : [];
    if (existing) removeFiles(existing.images.filter((u) => !keep.includes(u)));
    return {
      ...(existing ? { _id: existing._id } : {}),
      color,
      size,
      sku: String(r.sku || '').trim().slice(0, 40) || undefined,
      sellingPrice,
      mrp,
      isActive: r.isActive !== false,
      stock: existing ? existing.stock : Math.max(0, Math.floor(Number(r.stock) || 0)),
      images: keep,
    };
  });
  const keptIds = new Set(next.filter((v) => v._id).map((v) => String(v._id)));
  (product.variants || []).filter((v) => !keptIds.has(String(v._id))).forEach((v) => removeFiles(v.images));
  // A product that gets variants keeps no separate stock of its own
  product.variants = next;
  product.markModified('variants');
}

async function create(req, res) {
  const body = { ...req.body };
  const cat = await validateCatalog(body);
  if (!body.sku) body.sku = await nextSku(req.seller, body.categoryId);
  else if (await Product.exists({ sellerId: req.sellerId, sku: body.sku, isDeleted: false })) throw ApiError.conflict('SKU already used by another product');
  const images = uploaded(req, 'images').slice(0, MAX_IMAGES);
  const videos = uploaded(req, 'videos').slice(0, MAX_VIDEOS);
  const variantsJson = body.variants;
  const attrsRaw = body.attributes;
  delete body.keepImages;
  delete body.keepVideos;
  delete body.variants;
  delete body.attributes;
  const spec = resolveCategorySpec(cat);
  const attributes = cleanAttributesMap(spec, attrsRaw);
  const product = new Product({ ...body, images, videos, attributes, sellerId: req.sellerId, barcode: body.barcode || body.sku });
  if (variantsJson) applyVariants(product, variantsJson);
  validateCategoryRequirements(cat, { variants: product.variants, attributes: product.attributes });
  if (product.variants.length && body.sellingPrice === undefined) product.sellingPrice = 0; // set from variants on save
  await product.save();
  if (product.variants.length) {
    const opening = product.variants.filter((v) => v.stock > 0).map((v) => ({ sellerId: req.sellerId, productId: product._id, variantId: v._id, variantLabel: Product.variantLabel(v), change: v.stock, balanceAfter: v.stock, reason: 'Added', note: 'Opening stock', byType: 'Seller', by: req.sellerId }));
    if (opening.length) await StockMovement.insertMany(opening);
  } else if (body.stock > 0) {
    await StockMovement.create({ sellerId: req.sellerId, productId: product._id, change: product.stock, balanceAfter: product.stock, reason: 'Added', note: 'Opening stock', byType: 'Seller', by: req.sellerId });
  }
  if (product.isActive) await announceNewProduct(req.seller, product);
  return created(res, product, 'Product added successfully');
}

async function update(req, res) {
  const product = await findProduct(req);
  const body = { ...req.body };
  const targetCatId = body.categoryId || product.categoryId;
  const cat = await validateCatalog({ categoryId: targetCatId, subCategoryId: body.subCategoryId, gstRate: body.gstRate });
  if (body.sku && body.sku !== product.sku && (await Product.exists({ sellerId: req.sellerId, sku: body.sku, isDeleted: false, _id: { $ne: product._id } }))) {
    throw ApiError.conflict('SKU already used by another product');
  }
  if (body.isActive && product.disabledByAdmin) throw ApiError.forbidden(`This product was disabled by the admin${product.adminNote ? `: ${product.adminNote}` : ''}`);
  // Stock is changed only through inventory adjustments so every change is logged
  delete body.stock;

  // Media: keep the ones listed in keepImages / keepVideos (JSON arrays), then append new uploads
  product.images = mergeMedia(product.images, body.keepImages, uploaded(req, 'images'), MAX_IMAGES);
  product.videos = mergeMedia(product.videos || [], body.keepVideos, uploaded(req, 'videos'), MAX_VIDEOS);
  delete body.keepImages;
  delete body.keepVideos;
  const variantsJson = body.variants;
  const attrsRaw = body.attributes;
  delete body.variants;
  delete body.attributes;
  Object.assign(product, body);
  const spec = resolveCategorySpec(cat);
  if (attrsRaw !== undefined) {
    product.attributes = cleanAttributesMap(spec, attrsRaw);
    product.markModified('attributes');
  }
  if (variantsJson !== undefined) {
    const before = new Set((product.variants || []).map((v) => String(v._id)));
    applyVariants(product, variantsJson);
    validateCategoryRequirements(cat, { variants: product.variants, attributes: product.attributes });
    await product.save();
    // Opening stock of newly added variants is logged like any stock change
    const added = product.variants.filter((v) => !before.has(String(v._id)) && v.stock > 0);
    if (added.length) {
      await StockMovement.insertMany(added.map((v) => ({ sellerId: req.sellerId, productId: product._id, variantId: v._id, variantLabel: Product.variantLabel(v), change: v.stock, balanceAfter: v.stock, reason: 'Added', note: 'Opening stock', byType: 'Seller', by: req.sellerId })));
    }
  } else {
    validateCategoryRequirements(cat, { variants: product.variants, attributes: product.attributes });
    await product.save();
  }
  return ok(res, product, 'Product updated');
}

/** POST /products/:id/variants/:variantId/images - photos for one colour / size combination */
async function addVariantImages(req, res) {
  const product = await findProduct(req);
  const variant = product.variants.id(req.params.variantId);
  if (!variant) {
    removeFiles((req.files || []).map((f) => fileUrl('products', f.filename)));
    throw ApiError.notFound('Variant not found');
  }
  const added = (req.files || []).map((f) => fileUrl('products', f.filename));
  if (!added.length) throw ApiError.badRequest('Choose at least one photo');
  const all = [...variant.images, ...added];
  removeFiles(all.slice(MAX_VARIANT_IMAGES));
  variant.images = all.slice(0, MAX_VARIANT_IMAGES);
  await product.save();
  return ok(res, { images: variant.images }, 'Photos added');
}

async function remove(req, res) {
  const product = await findProduct(req);
  product.isDeleted = true;
  product.isActive = false;
  await product.save();
  return ok(res, null, 'Product deleted');
}

async function toggle(req, res) {
  const product = await findProduct(req);
  if (req.body.isActive && product.disabledByAdmin) throw ApiError.forbidden(`This product was disabled by the admin${product.adminNote ? `: ${product.adminNote}` : ''}`);
  product.isActive = req.body.isActive;
  await product.save();
  return ok(res, product, product.isActive ? 'Product is now visible to customers' : 'Product hidden from customers');
}

/** POST /products/bulk { ids, action: activate|deactivate|delete|price, percent } */
async function bulk(req, res) {
  const { ids, action, percent } = req.body;
  const filter = { _id: { $in: ids }, sellerId: req.sellerId, isDeleted: false };
  let modified = 0;
  if (action === 'activate') modified = (await Product.updateMany({ ...filter, disabledByAdmin: { $ne: true } }, { isActive: true })).modifiedCount;
  else if (action === 'deactivate') modified = (await Product.updateMany(filter, { isActive: false })).modifiedCount;
  else if (action === 'delete') modified = (await Product.updateMany(filter, { isDeleted: true, isActive: false })).modifiedCount;
  else if (action === 'price') {
    const products = await Product.find(filter);
    for (const p of products) {
      p.sellingPrice = Math.max(0, Math.round(p.sellingPrice * (1 + percent / 100) * 100) / 100);
      await p.save(); // recomputes GST & final price
      modified += 1;
    }
  }
  return ok(res, { modified }, `${modified} product(s) updated`);
}

/** GET /products/:id/barcode - QR code (PNG data URL) that encodes the SKU */
async function barcode(req, res) {
  const product = await findProduct(req);
  if (!product.sku) {
    product.sku = await nextSku(req.seller, product.categoryId);
    product.barcode = product.sku;
    await product.save();
  }
  const qr = await QRCode.toDataURL(product.barcode || product.sku, { width: 320, margin: 1 });
  return ok(res, { barcode: product.barcode || product.sku, sku: product.sku, qrCode: qr, name: product.name, price: product.finalPrice });
}

/**
 * POST /products/bulk-upload (csvFile)
 * Columns: name, category, subCategory, sellingPrice, mrp, costPrice, gstRate, stock, sku, description, lowStockThreshold
 */
async function bulkUpload(req, res) {
  if (!req.file) throw ApiError.badRequest('Please upload a CSV file');
  let rows;
  try {
    rows = parse(req.file.buffer.toString('utf8').replace(/^﻿/, ''), { columns: (h) => h.map((c) => c.trim().toLowerCase()), skip_empty_lines: true, trim: true });
  } catch (err) {
    throw ApiError.badRequest(`Could not read CSV: ${err.message}`);
  }
  if (!rows.length) throw ApiError.badRequest('CSV file is empty');
  if (rows.length > 1000) throw ApiError.badRequest('Maximum 1000 products per upload');

  const slabs = (await getSettings()).gstSettings.slabs.map((s) => s.percentage);
  const categories = await Category.find({ isActive: true });
  const subs = await SubCategory.find({ isActive: true });
  const errors = [];
  let uploadedCount = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const rowNo = i + 2;
    try {
      const name = r.name?.trim();
      if (!name) throw new Error('Name is required');
      const cat = categories.find((c) => c.name.toLowerCase() === String(r.category || '').trim().toLowerCase());
      if (!cat) throw new Error(`Unknown category "${r.category || ''}"`);
      const sub = r.subcategory ? subs.find((s) => String(s.categoryId) === String(cat._id) && s.name.toLowerCase() === r.subcategory.trim().toLowerCase()) : null;
      if (r.subcategory && !sub) throw new Error(`Unknown sub-category "${r.subcategory}"`);
      const sellingPrice = Number(r.sellingprice);
      if (!(sellingPrice >= 0) || r.sellingprice === '') throw new Error('Invalid sellingPrice');
      const gstRate = r.gstrate === undefined || r.gstrate === '' ? 0 : Number(r.gstrate);
      if (!slabs.includes(gstRate)) throw new Error(`GST must be one of ${slabs.join('/')}`);
      const stock = r.stock ? parseInt(r.stock, 10) : 0;
      if (!(stock >= 0)) throw new Error('Invalid stock');
      let sku = r.sku?.trim();
      if (sku && (await Product.exists({ sellerId: req.sellerId, sku, isDeleted: false }))) throw new Error(`SKU ${sku} already exists`);
      if (!sku) sku = await nextSku(req.seller, cat._id);
      const product = await Product.create({
        sellerId: req.sellerId, name, categoryId: cat._id, subCategoryId: sub?._id, description: r.description,
        sellingPrice, mrp: r.mrp ? Number(r.mrp) : undefined, costPrice: r.costprice ? Number(r.costprice) : undefined,
        gstRate, stock, sku, barcode: sku, lowStockThreshold: r.lowstockthreshold ? parseInt(r.lowstockthreshold, 10) : 5,
      });
      if (stock > 0) await StockMovement.create({ sellerId: req.sellerId, productId: product._id, change: stock, balanceAfter: stock, reason: 'Added', note: 'Bulk upload', byType: 'Seller', by: req.sellerId });
      uploadedCount += 1;
    } catch (err) {
      errors.push({ row: rowNo, name: r.name, message: err.message });
    }
  }
  return ok(res, { uploadedCount, failedCount: errors.length, errors }, `${uploadedCount} product(s) added`);
}

async function csvTemplate(_req, res) {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="products-template.csv"');
  res.send('name,category,subCategory,sellingPrice,mrp,costPrice,gstRate,stock,sku,description,lowStockThreshold\nRed Casual Shoes,Footwear,Casual Shoes,500,600,300,18,10,,Comfortable red shoes,5\n');
}

/** GET /categories (+ sub-categories + category spec rules) for product forms */
async function categories(_req, res) {
  const [cats, subs] = await Promise.all([Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }), SubCategory.find({ isActive: true }).sort({ name: 1 })]);
  return ok(
    res,
    cats.map((c) => ({
      _id: c._id,
      name: c.name,
      icon: c.icon,
      specConfig: resolveCategorySpec(c),
      subCategories: subs.filter((s) => String(s.categoryId) === String(c._id)).map((s) => ({ _id: s._id, name: s.name })),
    }))
  );
}

module.exports = { list, quickSearch, getOne, create, update, remove, toggle, bulk, barcode, bulkUpload, csvTemplate, categories, addSubCategory, addVariantImages };

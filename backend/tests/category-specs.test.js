const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  resolveCategorySpec,
  cleanAttributesMap,
  findMissingRequirements,
  validateCategoryRequirements,
} = require('../src/config/categorySpecs');

describe('Category specifications and compulsory variant rules', () => {
  test('Footwear requires Size (UK / India), Colour, and Upper Material', () => {
    const footwear = { name: 'Footwear' };
    const spec = resolveCategorySpec(footwear);
    assert.equal(spec.sizeRequired, true);
    assert.equal(spec.colorRequired, true);
    assert.equal(spec.sizeGuideType, 'footwear');
    assert.throws(() => validateCategoryRequirements(footwear, { variants: [], attributes: {} }), /Size \(UK \/ India\) is required/);
    assert.throws(
      () => validateCategoryRequirements(footwear, { variants: [{ color: 'Brown', size: '' }], attributes: { material: 'Genuine Leather' } }),
      /must include Size/
    );
    assert.throws(
      () => validateCategoryRequirements(footwear, { variants: [{ color: 'Brown', size: '8' }], attributes: {} }),
      /Upper Material is required/
    );
    assert.doesNotThrow(() =>
      validateCategoryRequirements(footwear, {
        variants: [{ color: 'Brown', size: '8' }],
        attributes: { material: 'Genuine Leather' },
      })
    );
  });

  test('Grocery requires Pack Size / Net Weight and Dietary Preference', () => {
    const grocery = { name: 'Grocery' };
    const spec = resolveCategorySpec(grocery);
    assert.equal(spec.sizeRequired, true);
    assert.equal(spec.colorRequired, false);
    assert.throws(() => validateCategoryRequirements(grocery, { variants: [], attributes: { dietary: 'Veg' } }), /Pack Size/);
    assert.doesNotThrow(() =>
      validateCategoryRequirements(grocery, {
        variants: [{ color: '', size: '1kg' }],
        attributes: { dietary: 'Veg' },
      })
    );
  });

  test('Admin specConfig overrides preset defaults cleanly', () => {
    const customCat = {
      name: 'Custom Category',
      specConfig: { sizeRequired: true, sizeLabel: 'Capacity', sizePresets: ['500ml', '1L'], colorRequired: false },
    };
    const spec = resolveCategorySpec(customCat);
    assert.equal(spec.sizeRequired, true);
    assert.equal(spec.sizeLabel, 'Capacity');
    assert.deepEqual(spec.sizePresets, ['500ml', '1L']);
    const missing = findMissingRequirements(customCat, { variants: [], attributes: {} });
    assert.deepEqual(missing, ['Capacity']);
  });

  test('cleanAttributesMap trims values and drops blanks', () => {
    const spec = resolveCategorySpec({ name: 'Fashion' });
    const cleaned = cleanAttributesMap(spec, JSON.stringify({ fabric: '  Cotton ', fitType: '' }));
    assert.deepEqual(cleaned, { fabric: 'Cotton' });
  });
});

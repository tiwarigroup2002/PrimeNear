const mongoose = require('mongoose');

const specFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: ['text', 'select'], default: 'text' },
    required: { type: Boolean, default: false },
    options: [String],
    placeholder: String,
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    icon: String,
    description: String,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    specConfig: {
      sizeRequired: Boolean,
      sizeLabel: String,
      sizePresets: [String],
      colorRequired: Boolean,
      colorLabel: String,
      colorPresets: [String],
      sizeGuideType: { type: String, enum: ['footwear', 'apparel', null], default: undefined },
      fields: [specFieldSchema],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);

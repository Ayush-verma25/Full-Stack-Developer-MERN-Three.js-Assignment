import mongoose from 'mongoose';

const hotspotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 360 },
    tag: { type: String, default: 'Detail', trim: true, maxlength: 32 },
    position: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      z: { type: Number, required: true },
    },
  },
  { _id: false }
);

const viewerSettingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: 'Untitled Preset',
    },
    modelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ModelAsset',
      default: null,
    },
    modelName: {
      type: String,
      default: '',
      trim: true,
      maxlength: 140,
    },
    modelUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 600,
    },
    backgroundColor: {
      type: String,
      required: true,
      match: /^#([0-9a-fA-F]{6})$/,
      default: '#f0eee9',
    },
    wireframeMode: {
      type: Boolean,
      required: true,
      default: false,
    },
    showGrid: {
      type: Boolean,
      default: true,
    },
    showHotspots: {
      type: Boolean,
      default: true,
    },
    autoRotate: {
      type: Boolean,
      default: false,
    },
    hdriPreset: {
      type: String,
      enum: ['studio', 'showroom', 'daylight', 'gallery', 'none'],
      default: 'studio',
    },
    lighting: {
      ambientIntensity: { type: Number, min: 0, max: 3, default: 0.65 },
      directionalIntensity: { type: Number, min: 0, max: 5, default: 1.85 },
      exposure: { type: Number, min: 0.2, max: 2.5, default: 1.05 },
    },
    materialOverride: {
      preset: {
        type: String,
        enum: ['original', 'oak', 'walnut', 'brass', 'velvet', 'ceramic', 'boucle', 'glass'],
        default: 'original',
      },
      colorTint: {
        type: String,
        match: /^#([0-9a-fA-F]{6})$/,
        default: '#ffffff',
      },
      useTint: { type: Boolean, default: false },
      roughness: { type: Number, min: 0, max: 1, default: 0.55 },
      metalness: { type: Number, min: 0, max: 1, default: 0.08 },
      targetMesh: { type: String, default: '__all__' },
    },
    cameraPosition: {
      x: { type: Number, default: 2.8 },
      y: { type: Number, default: 1.9 },
      z: { type: Number, default: 3.1 },
    },
    cameraTarget: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0.55 },
      z: { type: Number, default: 0 },
    },
    hotspots: {
      type: [hotspotSchema],
      default: [],
    },
    savedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        ret.timestamp = (ret.savedAt || ret.createdAt || new Date()).toISOString();
        return ret;
      },
    },
  }
);

viewerSettingSchema.index({ createdAt: -1 });
viewerSettingSchema.index({ modelUrl: 1, createdAt: -1 });

export const ViewerSetting = mongoose.model('ViewerSetting', viewerSettingSchema);

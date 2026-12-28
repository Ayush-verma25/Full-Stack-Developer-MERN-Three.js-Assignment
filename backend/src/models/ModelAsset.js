import mongoose from 'mongoose';

const modelAssetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    storageDriver: {
      type: String,
      enum: ['local', 's3'],
      default: 'local',
    },
    fileUrl: {
      type: String,
      required: true,
      trim: true,
    },
    relativePath: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      default: 'model/gltf-binary',
    },
    format: {
      type: String,
      enum: ['glb', 'gltf'],
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      default: 'Custom Upload',
      trim: true,
    },
    isSeeded: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      default: '',
      maxlength: 500,
    },
    defaultHotspots: {
      type: [
        {
          id: { type: String, required: true },
          title: { type: String, required: true },
          description: { type: String, default: '' },
          position: {
            x: { type: Number, required: true },
            y: { type: Number, required: true },
            z: { type: Number, required: true },
          },
          tag: { type: String, default: 'Material' },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        return ret;
      },
    },
  }
);

modelAssetSchema.index({ isSeeded: -1, createdAt: -1 });

export const ModelAsset = mongoose.model('ModelAsset', modelAssetSchema);

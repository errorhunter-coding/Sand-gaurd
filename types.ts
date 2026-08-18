
export enum SandZone {
  ZONE_I = 'Zone I (Coarse)',
  ZONE_II = 'Zone II (Medium)',
  ZONE_III = 'Zone III (Fine)',
  ZONE_IV = 'Zone IV (Very Fine)',
}

export enum IntendedUse {
  RCC_SLAB = 'RCC Slab (Structural)',
  COLUMN_BEAM = 'Column & Beam Casting',
  BRICK_MASONRY = 'Brick Masonry',
  PLASTERING = 'Plastering',
  ROAD_BASE = 'Pavement / Road Base',
}

export enum SoilType {
  SANDY = 'Sandy Soil',
  SILTY = 'Silty Soil',
  CLAYEY = 'Clayey Soil',
  MIXED = 'Mixed / Loamy Soil',
  SALINE = 'Saline Soil',
}

export enum BuildingType {
  RESIDENTIAL = 'Residential Building',
  LOW_RISE_COMMERCIAL = 'Low-rise Commercial',
  COMPOUND_WALL = 'Compound Wall',
  TEMPORARY = 'Temporary Structure',
}

export interface SensorData {
  n: number;
  p: number;
  k: number;
  ph: number;
  moisture: number;
  ec: number; // Electrical Conductivity (dS/m)
  temperature: number; // Celsius
}

export interface GrainAnalysis {
  finePercent: number;
  mediumPercent: number;
  coarsePercent: number;
  impurities: string[];
  cleanlinessRating: number;
}

export interface AnalysisResult {
  // Common
  qualityScore: number;
  recommendations: string[];
  
  // Sand Specific
  zone?: SandZone;
  grainMetrics?: {
    fine: number;
    medium: number;
    coarse: number;
  };
  phAnalysis?: {
    status: 'Safe' | 'Warning' | 'Reject';
    message: string;
  };
  mixRecommendation?: {
    ratio: string;
    w_c_ratio: number;
  };
  suitabilityMatrix?: any[];

  // Soil Specific (Enhanced with Codebook Data)
  soilType?: SoilType;
  confidence?: number;
  suitability?: string; // Likely Suitable, Needs Testing, Unsuitable
  
  geotechnical?: {
    sbc_estimate: string; // e.g. "100-200 kPa"
    spt_n_estimate: number; // Estimated N-value
    soil_consistency: string; // e.g. "Medium Dense", "Stiff"
  };

  foundationSuggestion?: {
    type: string; 
    reason: string;
    depth_recommendation?: string;
  };

  risks?: {
    salinity: 'Low' | 'Medium' | 'High';
    moisture: 'Low' | 'Medium' | 'High';
    aggressiveness: 'Low' | 'Medium' | 'High'; // Chemical aggressiveness to concrete
    settlement: 'Negligible' | 'Moderate' | 'Critical';
  };

  properties?: {
    drainage: string;
    plasticity: string;
    swellingRisk: string;
    compaction: string;
  };
  
  riskFlags?: any[];
  disclaimer?: string;
}

export interface HistoryItem {
  id: string;
  date: string;
  timestamp: number;
  projectType: 'sand' | 'soil';
  sensors: SensorData;
  result: AnalysisResult;
  imageData: string | null;
  location?: { latitude: number; longitude: number };
}


import { GoogleGenAI, Type } from "@google/genai";
import { SensorData, IntendedUse, SandZone, SoilType, BuildingType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeSandQuality(
  imageData: string,
  sensors: SensorData,
  selectedUse: IntendedUse
) {
  const prompt = `
    Role: Senior Construction Materials Scientist.
    Objective: Structural sand analysis strictly following IS 383:2016.
    
    Data:
    - Image: Provided
    - pH: ${sensors.ph}
    - Moisture: ${sensors.moisture}%
    - NPK: N:${sensors.n}, P:${sensors.p}, K:${sensors.k}
    - Use: ${selectedUse}

    Task:
    1. Sieve Analysis (Fine/Med/Coarse).
    2. Zone Classification (I-IV).
    3. Impurity Detection.
    4. Mix Ratio Calculation.

    Return JSON.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { data: imageData.split(',')[1], mimeType: 'image/jpeg' } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          zone: { type: Type.STRING, enum: Object.values(SandZone) },
          qualityScore: { type: Type.NUMBER },
          grainMetrics: {
            type: Type.OBJECT,
            properties: {
              fine: { type: Type.NUMBER },
              medium: { type: Type.NUMBER },
              coarse: { type: Type.NUMBER }
            },
            required: ["fine", "medium", "coarse"]
          },
          phAnalysis: {
            type: Type.OBJECT,
            properties: {
              status: { type: Type.STRING, enum: ["Safe", "Warning", "Reject"] },
              effectOnCement: { type: Type.STRING }
            },
            required: ["status", "effectOnCement"]
          },
          suitabilityMatrix: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                use: { type: Type.STRING },
                status: { type: Type.STRING, enum: ["Pass", "Warning", "Reject"] },
                reason: { type: Type.STRING }
              }
            }
          },
          mixRecommendation: {
            type: Type.OBJECT,
            properties: {
              ratio: { type: Type.STRING },
              w_c_ratio: { type: Type.NUMBER }
            },
            required: ["ratio", "w_c_ratio"]
          },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["zone", "qualityScore", "phAnalysis", "suitabilityMatrix", "mixRecommendation", "recommendations"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function analyzeSoilQuality(
  imageData: string,
  sensors: SensorData,
  selectedBuilding: BuildingType
) {
  const prompt = `
    Role: Senior Geotechnical Engineer.
    Objective: Soil screening and Foundation recommendation based on IS 2131, IS 6403, and IS 1498.

    Reference Data (From Codebook):
    - SBC Values (kPa): Soft Clay <75, Firm Clay 75-100, Stiff Clay 100-200, Loose Sand 100-200, Med Sand 200-400, Dense Sand 400-600.
    - SPT N-Value Correlation: Loose Sand (N<10), Med Sand (N 10-30), Dense (N>30). Soft Clay (N<4).
    - Settlement: High moisture in clay -> Consolidation risk. Sand -> Immediate settlement only.

    Input Data:
    - Visual Texture: [Image Provided] - Analyze for grain size, cohesion, and density.
    - pH: ${sensors.ph} (Aggressiveness)
    - Moisture: ${sensors.moisture}% (Consistency/Saturation)
    - EC: ${sensors.ec} dS/m (Salinity)
    - Structure: ${selectedBuilding}

    Task:
    1. Classify Soil Type (IS 1498).
    2. ESTIMATE Safe Bearing Capacity (SBC) range based on visual density and moisture.
    3. ESTIMATE SPT N-Value based on visual relative density/consistency.
    4. Select Foundation Type (Isolated, Combined, Raft, Pile) & Depth Recommendation.
       - Use Shallow (Isolated) for Dense Sand/Stiff Clay.
       - Use Deep (Pile) for Soft Clay/Loose Sand with high loads.
    5. Assess Risks (Salinity, Settlement, Aggressiveness).

    Return JSON. Mandatory Disclaimer required.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { data: imageData.split(',')[1], mimeType: 'image/jpeg' } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          soilType: { type: Type.STRING, enum: Object.values(SoilType) },
          confidence: { type: Type.NUMBER },
          suitability: { type: Type.STRING, enum: ["Likely Suitable", "Needs Geotechnical Testing", "Unsuitable"] },
          
          geotechnical: {
            type: Type.OBJECT,
            properties: {
              sbc_estimate: { type: Type.STRING, description: "Estimated Safe Bearing Capacity in kPa (e.g., 150-200)" },
              spt_n_estimate: { type: Type.NUMBER, description: "Estimated SPT N-Value" },
              soil_consistency: { type: Type.STRING, description: "e.g., Medium Dense, Stiff, Soft" }
            },
            required: ["sbc_estimate", "spt_n_estimate", "soil_consistency"]
          },

          foundationSuggestion: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              reason: { type: Type.STRING },
              depth_recommendation: { type: Type.STRING, description: "Recommended depth in meters (e.g., 1.5 - 2.0 m)" }
            },
            required: ["type", "reason", "depth_recommendation"]
          },
          
          risks: {
            type: Type.OBJECT,
            properties: {
              salinity: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
              moisture: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
              aggressiveness: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
              settlement: { type: Type.STRING, enum: ["Negligible", "Moderate", "Critical"] }
            },
            required: ["salinity", "moisture", "aggressiveness", "settlement"]
          },
          
          properties: {
            type: Type.OBJECT,
            properties: {
              drainage: { type: Type.STRING },
              plasticity: { type: Type.STRING },
              swellingRisk: { type: Type.STRING },
              compaction: { type: Type.STRING }
            },
            required: ["drainage", "plasticity", "swellingRisk", "compaction"]
          },
          
          riskFlags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                risk: { type: Type.STRING },
                severity: { type: Type.STRING, enum: ["Low", "Medium", "High"] },
                description: { type: Type.STRING }
              }
            }
          },
          recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          disclaimer: { type: Type.STRING }
        },
        required: ["soilType", "confidence", "suitability", "geotechnical", "foundationSuggestion", "risks", "properties", "riskFlags", "recommendations", "disclaimer"]
      }
    }
  });

  return JSON.parse(response.text);
}

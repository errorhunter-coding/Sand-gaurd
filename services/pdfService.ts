
import { jsPDF } from "jspdf";
import { SensorData, IntendedUse, BuildingType } from "../types";

export function generateSandReport(
  result: any, 
  sensors: SensorData, 
  selectedUse: IntendedUse, 
  imageData: string | null
) {
  const doc = new jsPDF();
  const reportId = Math.floor(Math.random() * 1000000);
  const date = new Date().toLocaleDateString();

  // Header & Branding
  doc.setFillColor(15, 23, 42); // Slate-900
  doc.rect(0, 0, 210, 40, 'F');
  doc.setTextColor(245, 158, 11); // Amber-500
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text("SANDGUARD PRO", 20, 25);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text("CONSTRUCTION SAND ANALYSIS REPORT", 20, 32);
  
  // Metadata
  doc.setTextColor(100, 116, 139);
  doc.text(`REPORT ID: #${reportId}`, 150, 20);
  doc.text(`DATE: ${date}`, 150, 27);
  doc.text(`CODE COMPLIANCE: IS 383, IS 456`, 150, 34);

  let y = 50;

  if (imageData) {
    try {
      doc.addImage(imageData, 'JPEG', 140, y, 50, 50);
      doc.setDrawColor(200, 200, 200);
      doc.rect(140, y, 50, 50);
      doc.setFontSize(8);
      doc.text("SITE SAMPLE IMAGE", 140, y + 55);
    } catch (e) {}
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text("1. EXECUTIVE SUMMARY", 20, y);
  y += 10;
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Intended Usage: ${selectedUse}`, 20, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.text(`Overall Quality Score: ${result.qualityScore}/100`, 20, y);
  y += 7;
  doc.text(`Sand Classification: ${result.zone}`, 20, y);
  y += 15;

  doc.setFontSize(14);
  doc.text("2. CHEMICAL & PHYSICAL ANALYSIS", 20, y);
  y += 10;
  
  const sensorRows = [
    ["pH Level", `${sensors.ph.toFixed(1)}`, result.phAnalysis.status],
    ["Moisture Content", `${sensors.moisture.toFixed(1)}%`, sensors.moisture < 5 ? 'Optimal' : 'High'],
    ["Nitrogen (N)", `${sensors.n} ppm`, "-"],
    ["Phosphorus (P)", `${sensors.p} ppm`, "-"],
    ["Potassium (K)", `${sensors.k} ppm`, "-"]
  ];

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text("PARAMETER", 25, y);
  doc.text("VALUE", 70, y);
  doc.text("STATUS", 110, y);
  y += 2;
  doc.line(20, y, 130, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  sensorRows.forEach(row => {
    doc.text(row[0], 25, y);
    doc.text(row[1], 70, y);
    doc.text(row[2], 110, y);
    y += 7;
  });
  y += 15;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text("3. ENGINEERING RECOMMENDATIONS", 20, y);
  y += 10;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  result.recommendations.forEach((rec: string) => {
    const splitText = doc.splitTextToSize(`• ${rec}`, 170);
    doc.text(splitText, 20, y);
    y += (splitText.length * 6);
  });

  doc.save(`SandGuard_Report_${reportId}.pdf`);
}

export function generateSoilReport(
  result: any, 
  sensors: SensorData, 
  selectedBuilding: BuildingType, 
  imageData: string | null,
  location?: GeolocationCoordinates
) {
  const doc = new jsPDF();
  const reportId = Math.floor(Math.random() * 1000000);
  const date = new Date().toLocaleDateString();

  doc.setFillColor(30, 41, 59); // Slate-800
  doc.rect(0, 0, 210, 40, 'F');
  doc.setTextColor(14, 165, 233); // Sky-500
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text("SOIL SCAN PRO", 20, 25);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text("GEOTECHNICAL SCREENING (IS 1498 / IS 6403)", 20, 32);
  
  doc.setTextColor(148, 163, 184);
  doc.text(`REPORT ID: #${reportId}`, 150, 20);
  doc.text(`DATE: ${date}`, 150, 27);
  
  if (location) {
    doc.text(`LAT: ${location.latitude.toFixed(5)}  LONG: ${location.longitude.toFixed(5)}`, 150, 34);
  } else {
    doc.text(`LOCATION: Site Scan`, 150, 34);
  }

  let y = 55;

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`SOIL CLASSIFICATION: ${result.soilType.toUpperCase()}`, 20, y);
  y += 7;
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Confidence: ${result.confidence}% | Consistency: ${result.geotechnical.soil_consistency}`, 20, y);
  y += 10;
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text(`SUITABILITY: ${result.suitability.toUpperCase()}`, 20, y);
  y += 15;

  // Geotechnical Estimates
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text("GEOTECHNICAL ESTIMATES (PRELIMINARY)", 20, y);
  y += 8;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const geoReadings = [
    `Est. SBC: ${result.geotechnical.sbc_estimate} kPa`,
    `Est. SPT N-Value: ${result.geotechnical.spt_n_estimate}`,
    `Settlement Risk: ${result.risks.settlement}`
  ];
  doc.text(geoReadings.join('   |   '), 20, y);
  y += 15;

  // Sensor Table
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text("SITE SENSOR READINGS", 20, y);
  y += 8;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const readings = [
    `pH: ${sensors.ph.toFixed(1)}`,
    `Moisture: ${sensors.moisture.toFixed(1)}%`,
    `EC: ${sensors.ec.toFixed(2)} dS/m`,
    `Temp: ${sensors.temperature.toFixed(1)}°C`
  ];
  doc.text(readings.join('   |   '), 20, y);
  y += 15;

  // Foundation
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text("FOUNDATION RECOMMENDATION", 20, y);
  y += 8;
  doc.setFontSize(12);
  doc.setTextColor(14, 165, 233);
  doc.text(`${result.foundationSuggestion.type} (Depth: ${result.foundationSuggestion.depth_recommendation})`, 20, y);
  y += 6;
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  const splitReason = doc.splitTextToSize(result.foundationSuggestion.reason, 170);
  doc.text(splitReason, 20, y);
  y += (splitReason.length * 5) + 10;

  y += 5;
  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  const splitDisclaimer = doc.splitTextToSize(`DISCLAIMER: ${result.disclaimer}`, 170);
  doc.text(splitDisclaimer, 20, y);

  doc.save(`SoilScan_Report_${reportId}.pdf`);
}

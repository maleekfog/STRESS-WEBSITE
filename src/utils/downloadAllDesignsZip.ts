import JSZip from 'jszip';
import {
  BRAND,
  BRAND_PIGMENTS,
  COLLECTIONS,
  FACTORY_TRIM_STANDARDS,
} from '../data/brand';
import { Garment } from '../types/garment';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function csvCell(value: string | number): string {
  const s = String(value ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

async function fetchBinary(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export function buildDesignsMasterJson(garments: Garment[]) {
  return {
    brand: BRAND.name,
    slogan: BRAND.slogan,
    edition: BRAND.edition,
    exportedAt: new Date().toISOString(),
    totalDesigns: garments.length,
    collections: COLLECTIONS,
    mineralPigments: BRAND_PIGMENTS.map(({ id, name, hex, pantoneTcx, dyeChemistry, role }) => ({
      id,
      name,
      hex,
      pantoneTcx,
      dyeChemistry,
      role,
    })),
    mandatoryStandards: FACTORY_TRIM_STANDARDS,
    designs: garments.map((g) => ({
      id: g.id,
      number: g.number,
      styleCode: g.techPack.styleCode,
      collectionId: g.collectionId,
      name: g.name,
      category: g.category,
      priceUsd: g.price,
      sizes: g.sizes,
      pairedOutfitIds: g.outfitItemIds,
      fabricSpec: g.fabricSpec,
      washNote: g.washNote,
      redesignNote: g.redesignNote,
      primaryLogo: g.primaryLogo,
      techPack: g.techPack,
      images: {
        front: g.image,
        turnaround4Sides: g.turnaroundImage,
        onModelOutfit: g.modelImage,
      },
    })),
  };
}

export function buildDesignsCsv(garments: Garment[]): string {
  const header = [
    'Look #',
    'Style Code',
    'Collection',
    'Category',
    'Garment Name',
    'Luxury Price (USD)',
    'Sizes',
    'Fabric Type',
    'Composition',
    'Weight / GSM',
    'Pantone Ref',
    'Dye Formula',
    'Mandatory Distressing SOP',
    'Stitch Spec',
    'Seam Finish',
    'Logo Technique',
    'Logo Dimensions',
    'Logo Placement Offset',
    'Trims BOM',
  ];

  const rows = garments.map((g) => {
    const col = COLLECTIONS.find((c) => c.id === g.collectionId)?.name ?? g.collectionId;
    return [
      g.number,
      g.techPack.styleCode,
      col,
      g.category,
      g.name,
      g.price,
      g.sizes.join(' / '),
      g.techPack.fabricType,
      g.techPack.composition,
      g.techPack.gsmOrWeight,
      g.techPack.pantoneRef,
      g.techPack.dyeFormula,
      g.techPack.distressingSop,
      g.techPack.stitchSpec,
      g.techPack.seamFinish,
      g.techPack.logoTechnique,
      g.techPack.logoDimensionsMm,
      g.techPack.logoCoordinateOffsetMm,
      g.techPack.trimsBom.join(' | '),
    ]
      .map(csvCell)
      .join(',');
  });

  return [header.map(csvCell).join(','), ...rows].join('\n');
}

export async function downloadAllDesignsZip(
  garments: Garment[],
  onProgress?: (pct: number) => void,
): Promise<void> {
  const zip = new JSZip();

  zip.file(
    'README_STRESS_AW26.txt',
    [
      'stress — Composed Under Pressure',
      `${BRAND.edition}`,
      '',
      'COMPLETE 70-DESIGN LUXURY ARCHIVE & PRODUCTION PACKAGE',
      '--------------------------------------------------------',
      'Every folder inside DESIGNS/ contains:',
      '  - 01_front.jpg (Primary atelier studio render)',
      '  - 02_4_angle_turnaround.jpg (Front, Back, Left & Right orthographic turnaround)',
      '  - 03_on_model_outfit.jpg (Complete stress outfit lookbook photograph)',
      '  - spec.txt (Full cut-and-sew material, mandatory QC-05 distressing SOP & size grading)',
      '',
      'Root spreadsheets:',
      '  - ALL_70_DESIGNS_CATALOG.csv (Open in Excel / Google Sheets / Numbers)',
      '  - ALL_70_DESIGNS_MASTER.json (Complete structured technical catalog)',
      '',
      'NOTE: ALL 70 STRESS PRODUCTS MUST UNDERGO MANDATORY QC-05 HOUSE DISTRESSING.',
    ].join('\n'),
  );

  zip.file('ALL_70_DESIGNS_CATALOG.csv', buildDesignsCsv(garments));
  zip.file(
    'ALL_70_DESIGNS_MASTER.json',
    JSON.stringify(buildDesignsMasterJson(garments), null, 2),
  );

  const brandAssets = zip.folder('BRAND_ASSETS');
  if (brandAssets) {
    const [wordmarkSvg, sealSheet] = await Promise.all([
      fetchBinary(BRAND.logoAsset),
      fetchBinary(BRAND.emblemLogoAsset),
    ]);
    if (wordmarkSvg) brandAssets.file('stress_wordmark.svg', wordmarkSvg);
    if (sealSheet) brandAssets.file('fault_line_seal_sheet.jpg', sealSheet);
  }

  const designsRoot = zip.folder('DESIGNS');
  const total = garments.length;

  for (let idx = 0; idx < total; idx += 1) {
    const g = garments[idx];
    const folderName = `${g.number}_${g.techPack.styleCode}_${slugify(g.name)}`;
    const folder = designsRoot?.folder(folderName);

    if (folder) {
      const [frontBuf, turnBuf, modelBuf] = await Promise.all([
        fetchBinary(g.image),
        fetchBinary(g.turnaroundImage),
        fetchBinary(g.modelImage),
      ]);

      if (frontBuf) folder.file('01_front.jpg', frontBuf);
      if (turnBuf) folder.file('02_4_angle_turnaround.jpg', turnBuf);
      if (modelBuf) folder.file('03_on_model_outfit.jpg', modelBuf);

      const gradingLines = g.techPack.sizeGrading.map(
        (row) =>
          `  - ${row.pointOfMeasure}: ${Object.entries(row.values)
            .map(([sz, v]) => `${sz}=${v}`)
            .join(', ')}`,
      );

      folder.file(
        'spec.txt',
        [
          `LOOK ${g.number} · ${g.techPack.styleCode} · ${g.name}`,
          `Collection: ${g.collectionId} | Category: ${g.category} | Luxury Retail: $${g.price.toLocaleString()}`,
          `Sizes: ${g.sizes.join(', ')}`,
          '',
          `Fabric Type: ${g.techPack.fabricType}`,
          `Composition: ${g.techPack.composition}`,
          `Weight / GSM: ${g.techPack.gsmOrWeight}`,
          `Weave / Knit: ${g.techPack.knitOrWeave}`,
          `Shrinkage Spec: ${g.techPack.shrinkageSpec}`,
          `Pantone Ref: ${g.techPack.pantoneRef}`,
          `Dye Formula: ${g.techPack.dyeFormula}`,
          `Mandatory Distressing SOP (QC-05): ${g.techPack.distressingSop}`,
          `Stitch Spec: ${g.techPack.stitchSpec}`,
          `Seam Finish: ${g.techPack.seamFinish}`,
          `Logo Placement: ${g.primaryLogo.label} (${g.techPack.logoDimensionsMm} | ${g.techPack.logoCoordinateOffsetMm})`,
          `Logo Technique: ${g.techPack.logoTechnique}`,
          '',
          'Trims & Hardware BOM:',
          ...g.techPack.trimsBom.map((t) => `  - ${t}`),
          '',
          'Size Grading Measurements:',
          ...gradingLines,
        ].join('\n'),
      );
    }

    onProgress?.(Math.round(((idx + 1) / total) * 85));
  }

  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'STORE' },
    (meta) => {
      onProgress?.(Math.min(99, 85 + Math.round((meta.percent / 100) * 14)));
    },
  );

  onProgress?.(100);

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'stress-aw26-all-70-designs.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}

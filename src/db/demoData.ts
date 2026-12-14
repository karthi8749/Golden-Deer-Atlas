import { WorkspaceData } from '../types/workspace';
import { createId } from '../utils/id';

export function buildDemoShowcaseData(
  existingSettings: WorkspaceData['settings'],
  options?: { bumpUpdatedAt?: string },
): {
  data: WorkspaceData;
  sampleBlobs: Array<{ assetId: string; blob: Blob }>;
} {
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
  const stamp = (d: number) => options?.bumpUpdatedAt || daysAgo(d);
  const prodCoco = 'prod_cocopeat_init';
  const prodCoir = 'demo_prod_coir';

  const catSpec = 'demo_cat_spec';
  const catMarket = 'demo_cat_market';
  const catSupplier = 'demo_cat_supplier';

  const resCoirBoard = 'demo_res_coirboard';
  const resTrademap = 'demo_res_trademap';
  const resEuImport = 'demo_res_eu';

  const assetBlock = 'demo_asset_block';
  const assetSpecs = 'demo_asset_specs';

  const entrySpec = 'demo_entry_spec';
  const entryMarket = 'demo_entry_market';
  const entrySupplierDecision = 'demo_entry_supplier_decision';
  const entryLandedCost = 'demo_entry_cost';

  const supPollachi = 'demo_sup_pollachi';
  const supKangayam = 'demo_sup_kangayam';
  const buyNl = 'demo_buy_nl';

  const svgSampleBlock = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <rect width="800" height="500" fill="#F6F2EA"/>
    <rect x="40" y="40" width="720" height="420" rx="24" fill="#FFFFFF" stroke="#C89B3C" stroke-width="3"/>
    <rect x="120" y="130" width="280" height="190" rx="16" fill="#7A5640"/>
    <rect x="136" y="146" width="248" height="158" rx="10" fill="#8C654B" stroke="#C89B3C" stroke-dasharray="8 6" stroke-width="2"/>
    <text x="260" y="218" text-anchor="middle" fill="#FFFDF8" font-family="sans-serif" font-size="24" font-weight="bold">5 KG COCOPEAT</text>
    <text x="260" y="250" text-anchor="middle" fill="#FDE68A" font-family="sans-serif" font-size="16">30 x 30 x 12 cm · Low EC</text>
    <text x="450" y="165" fill="#0F1D36" font-family="sans-serif" font-size="22" font-weight="bold">Sample Inspection Card</text>
    <text x="450" y="205" fill="#475569" font-family="sans-serif" font-size="16">• Expansion: 72–75 Litres</text>
    <text x="450" y="235" fill="#475569" font-family="sans-serif" font-size="16">• Moisture: 14.2% (Tested)</text>
    <text x="450" y="265" fill="#475569" font-family="sans-serif" font-size="16">• EC Level: 0.41 mS/cm</text>
    <text x="450" y="295" fill="#475569" font-family="sans-serif" font-size="16">• Sand &amp; Fiber: &lt; 1.8%</text>
    <text x="450" y="345" fill="#C89B3C" font-family="sans-serif" font-size="15" font-weight="bold">Golden Deer Demo Image</text>
  </svg>`;

  const svgPallet = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <rect width="800" height="500" fill="#0F1D36"/>
    <rect x="36" y="36" width="728" height="428" rx="20" fill="#162848" stroke="#E0B85C" stroke-width="2.5"/>
    <text x="72" y="96" fill="#E0B85C" font-family="sans-serif" font-size="24" font-weight="bold">40ft High Cube Pallet Loading Layout</text>
    <rect x="72" y="135" width="300" height="240" rx="14" fill="#1F365E" stroke="#E0B85C" stroke-width="1.5"/>
    <text x="222" y="245" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="22" font-weight="bold">20 Pallets</text>
    <text x="222" y="278" text-anchor="middle" fill="#CBD5E1" font-family="sans-serif" font-size="16">~220 Blocks / Pallet = 4,400 Blocks</text>
    <text x="415" y="175" fill="#F8FAFC" font-family="sans-serif" font-size="18" font-weight="bold">Container Capacity Notes:</text>
    <text x="415" y="215" fill="#CBD5E1" font-family="sans-serif" font-size="16">• Net weight: 22 – 24 Metric Tons</text>
    <text x="415" y="248" fill="#CBD5E1" font-family="sans-serif" font-size="16">• ISPM-15 heat-treated pallets</text>
    <text x="415" y="281" fill="#CBD5E1" font-family="sans-serif" font-size="16">• Stretch wrap + corner boards</text>
    <text x="415" y="314" fill="#CBD5E1" font-family="sans-serif" font-size="16">• Port: Tuticorin (VOC Port)</text>
  </svg>`;

  const sampleBlobs = [
    { assetId: assetBlock, blob: new Blob([svgSampleBlock], { type: 'image/svg+xml' }) },
    { assetId: assetSpecs, blob: new Blob([svgPallet], { type: 'image/svg+xml' }) },
  ];

  const data: WorkspaceData = {
    schemaVersion: 1,
    updatedAt: stamp(0),
    deletedIds: {},
    products: [
      {
        id: prodCoco,
        name: 'Cocopeat',
        description: 'Washed low-EC 5kg compressed blocks and grow bags for commercial greenhouse horticulture.',
        coverAssetId: assetBlock,
        tags: ['Coir', 'Pollachi', 'Horticulture', 'HS 53050040'],
        targetCountries: ['Netherlands', 'South Korea', 'UAE'],
        researchStartDate: daysAgo(18).slice(0, 10),
        status: 'Researching',
        archived: false,
        pendingQuestions: 'Does Supplier #2 provide SGS batch EC certificate below 0.5 mS/cm before container stuffing?',
        nextPlannedAction: 'Request proforma quote for 1x40ft HC palletized shipment FOB Tuticorin.',
        createdAt: daysAgo(18),
        updatedAt: stamp(0),
      },
      {
        id: prodCoir,
        name: 'Coir Fibre',
        description: 'Secondary product idea to evaluate alongside cocopeat from the same Pollachi mill network.',
        tags: ['Coir', 'By-product'],
        targetCountries: ['China', 'Germany'],
        researchStartDate: daysAgo(6).slice(0, 10),
        status: 'Exploring',
        archived: false,
        pendingQuestions: 'Compare baled brown fibre vs white fibre export demand.',
        nextPlannedAction: 'Save top 3 Coir Board buyer leads.',
        createdAt: daysAgo(6),
        updatedAt: stamp(3),
      },
    ],
    stages: [
      { id: 'demo_stg_1', productId: prodCoco, title: 'Product Specs & Quality Grade', completed: true, order: 1, createdAt: daysAgo(16), updatedAt: stamp(10) },
      { id: 'demo_stg_2', productId: prodCoco, title: 'Shortlist 2+ Verified Pollachi Mills', completed: true, order: 2, createdAt: daysAgo(14), updatedAt: stamp(2) },
      { id: 'demo_stg_3', productId: prodCoco, title: 'Verify FOB + Freight Costing', completed: false, order: 3, createdAt: daysAgo(8), updatedAt: stamp(1) },
      { id: 'demo_stg_4', productId: prodCoco, title: 'Identify First 10 Overseas Importers', completed: false, order: 4, createdAt: daysAgo(5), updatedAt: stamp(5) },
    ],
    categories: [
      {
        id: catSpec,
        productId: prodCoco,
        name: 'Product Analysis',
        description: 'Grades, EC levels, moisture, compression specs, and HS code rules.',
        completionState: 'completed',
        order: 1,
        createdAt: daysAgo(17),
        updatedAt: stamp(2),
      },
      {
        id: catMarket,
        productId: prodCoco,
        name: 'Market Research',
        description: 'Top importing countries, seasonal demand windows, and greenhouse standards.',
        completionState: 'in_progress',
        order: 2,
        createdAt: daysAgo(14),
        updatedAt: stamp(1),
      },
      {
        id: catSupplier,
        productId: prodCoco,
        name: 'Supplier Research',
        description: 'Pollachi & Kangayam mill visits, drying yard hygiene, quotes, and lab reports.',
        completionState: 'in_progress',
        order: 3,
        createdAt: daysAgo(11),
        updatedAt: stamp(0),
      },
    ],
    entries: [
      {
        id: entrySpec,
        productId: prodCoco,
        categoryId: catSpec,
        title: '5kg Low-EC Cocopeat Block Specification',
        entryType: 'box',
        content:
          'EU greenhouse buyers insist on triple-washed low-EC pith.\nUnwashed high-EC cocopeat (> 1.5 mS/cm) sells cheaper but gets rejected for strawberry/tomato hydroponics.\nMoisture must stay 12–15% so blocks expand properly to 70–75L without mold in sea transit.',
        decisionRationale: 'Start export research strictly around Low-EC washed 5kg blocks rather than competing on low-margin unwashed pith.',
        customFields: [
          { id: createId('cf'), label: 'HS Code', value: '53050040', type: 'text' },
          { id: createId('cf'), label: 'Target EC', value: '< 0.5 mS/cm', type: 'text' },
          { id: createId('cf'), label: 'Moisture', value: '12% - 15%', type: 'text' },
          { id: createId('cf'), label: 'Block Weight', value: '5 kg (+/- 200g)', type: 'text' },
        ],
        tags: ['Low-EC', 'Specs', 'EU Standard'],
        linkedResourceIds: [resCoirBoard, resEuImport],
        linkedAssetIds: [assetBlock],
        revisions: [
          {
            id: 'demo_rev_1',
            savedAt: daysAgo(14),
            title: '5kg Cocopeat Block Specification (Initial Note)',
            content:
              'Basic 5kg compressed cocopeat blocks.\nTarget moisture around 18%.\nCan pack loose in container without pallets.',
            decisionRationale: 'Thought standard unwashed or single-washed block works for all buyers.',
            customFields: [
              { id: 'cf_old_1', label: 'HS Code', value: '53050040', type: 'text' },
              { id: 'cf_old_2', label: 'Target EC', value: '< 1.0 mS/cm', type: 'text' },
              { id: 'cf_old_3', label: 'Moisture', value: '18%', type: 'text' },
            ],
            changeSummary: 'Initial draft before checking European greenhouse buyer requirements.',
          },
          {
            id: 'demo_rev_2',
            savedAt: daysAgo(2),
            title: '5kg Low-EC Cocopeat Block Specification',
            content:
              'EU greenhouse buyers insist on triple-washed low-EC pith.\nUnwashed high-EC cocopeat (> 1.5 mS/cm) sells cheaper but gets rejected for strawberry/tomato hydroponics.\nMoisture must stay 12–15% so blocks expand properly to 70–75L without mold in sea transit.',
            decisionRationale: 'Start export research strictly around Low-EC washed 5kg blocks rather than competing on low-margin unwashed pith.',
            customFields: [
              { id: 'cf_new_1', label: 'HS Code', value: '53050040', type: 'text' },
              { id: 'cf_new_2', label: 'Target EC', value: '< 0.5 mS/cm', type: 'text' },
              { id: 'cf_new_3', label: 'Moisture', value: '12% - 15%', type: 'text' },
              { id: 'cf_new_4', label: 'Block Weight', value: '5 kg (+/- 200g)', type: 'text' },
            ],
            changeSummary: 'Tightened EC < 0.5 and moisture 12-15% after reading Dutch substrate standards.',
          },
        ],
        createdAt: daysAgo(14),
        updatedAt: stamp(2),
      },
      {
        id: entryMarket,
        productId: prodCoco,
        categoryId: catMarket,
        title: 'Target Country Demand: Netherlands vs South Korea',
        entryType: 'finding',
        content:
          'Netherlands is Europe’s greenhouse hub (high quality bar, prefers palletized 40ft HC + SGS cert).\nSouth Korea & UAE also buy steady volumes with slightly more flexible packaging.\nPeak inquiry cycle for European spring planting starts Sept–Jan.',
        customFields: [
          { id: createId('cf'), label: 'Primary Port (EU)', value: 'Rotterdam', type: 'text' },
          { id: createId('cf'), label: 'Peak Ordering', value: 'Sep - Jan', type: 'text' },
        ],
        tags: ['Netherlands', 'South Korea', 'Demand'],
        linkedResourceIds: [resTrademap],
        linkedAssetIds: [assetSpecs],
        revisions: [],
        createdAt: daysAgo(9),
        updatedAt: stamp(1),
      },
      {
        id: entrySupplierDecision,
        productId: prodCoco,
        categoryId: catSupplier,
        title: 'Why I shortlisted Pollachi Mill B over Mill A',
        entryType: 'decision',
        content:
          'Mill A quoted ₹2/kg cheaper, but dries coir pith on open soil ground (higher sand & weed seed risk).\nMill B uses full concrete drying yards, automated sieving, and tests every batch with a calibrated EC meter.',
        decisionRationale: 'A single rejected container wipes out 10 shipments of profit — quality reliability beats ₹2/kg savings.',
        customFields: [
          { id: createId('cf'), label: 'Sourcing Hub', value: 'Pollachi, TN', type: 'text' },
          { id: createId('cf'), label: 'Port Distance', value: '~260 km to Tuticorin', type: 'text' },
        ],
        tags: ['Pollachi', 'Quality', 'Decision'],
        linkedResourceIds: [],
        linkedAssetIds: [],
        revisions: [],
        createdAt: daysAgo(5),
        updatedAt: stamp(0),
      },
      {
        id: entryLandedCost,
        productId: prodCoco,
        categoryId: catSupplier,
        title: 'FOB Price & Palletization Revision',
        entryType: 'note',
        content:
          'Updated FOB cost to $218/MT including ISPM-15 heat-treated pallets, corner boards, and stretch wrap.\nTuticorin CHA + Fumigation + Phyto certificate adds ~$280 per 40ft container.',
        decisionRationale: 'Palletized containers reduce buyer unloading cost in Europe and command better trust.',
        customFields: [
          { id: createId('cf'), label: 'Estimated FOB / MT', value: '$218', type: 'currency' },
          { id: createId('cf'), label: 'Pallet Cost / Container', value: '$420', type: 'currency' },
        ],
        tags: ['FOB', 'Palletizing', 'Cost'],
        linkedResourceIds: [],
        linkedAssetIds: [assetSpecs],
        revisions: [
          {
            id: 'demo_rev_cost_1',
            savedAt: daysAgo(10),
            title: 'FOB Price & Palletization Revision',
            content: 'Initial rough quote: $185/MT floor-loaded without pallets.\nNo third-party SGS check budgeted.',
            customFields: [{ id: 'cf_c_1', label: 'Estimated FOB / MT', value: '$185', type: 'currency' }],
            changeSummary: 'Rough first estimate from online directory.',
          },
          {
            id: 'demo_rev_cost_2',
            savedAt: daysAgo(1),
            title: 'FOB Price & Palletization Revision',
            content:
              'Updated FOB cost to $218/MT including ISPM-15 heat-treated pallets, corner boards, and stretch wrap.\nTuticorin CHA + Fumigation + Phyto certificate adds ~$280 per 40ft container.',
            customFields: [
              { id: 'cf_c_2', label: 'Estimated FOB / MT', value: '$218', type: 'currency' },
              { id: 'cf_c_3', label: 'Pallet Cost / Container', value: '$420', type: 'currency' },
            ],
            changeSummary: 'Added palletizing, CHA, and SGS inspection after real mill call.',
          },
        ],
        createdAt: daysAgo(10),
        updatedAt: stamp(1),
      },
    ],
    canvasNodes: [
      {
        id: 'demo_cn_1',
        productId: prodCoco,
        categoryId: catSpec,
        type: 'box',
        title: 'Low-EC 5kg Block Spec',
        body: 'EC < 0.5 mS/cm · Moisture 12-15% · HS 53050040',
        x: 50,
        y: 60,
        linkedEntryId: entrySpec,
        customFields: [{ id: 'dcf1', label: 'EC', value: '< 0.5', type: 'text' }],
        updatedAt: stamp(2),
      },
      {
        id: 'demo_cn_2',
        productId: prodCoco,
        categoryId: catSpec,
        type: 'supplier',
        title: 'Pollachi Mill B (Concrete Yard)',
        body: 'Sand < 1.8% · FOB Tuticorin ~$218/MT palletized',
        x: 360,
        y: 60,
        linkedContactId: supPollachi,
        customFields: [],
        updatedAt: stamp(1),
      },
      {
        id: 'demo_cn_3',
        productId: prodCoco,
        categoryId: catSpec,
        type: 'image',
        title: '5kg Sample Inspection Photo',
        body: 'Visual check of compression & expansion ratio',
        x: 60,
        y: 260,
        linkedAssetId: assetBlock,
        customFields: [],
        updatedAt: stamp(2),
      },
      {
        id: 'demo_cn_4',
        productId: prodCoco,
        categoryId: catSpec,
        type: 'decision',
        title: 'Target EU Palletized 40ft HC',
        body: '20 pallets · 4,400 blocks · Include SGS lab test',
        x: 670,
        y: 120,
        linkedEntryId: entrySupplierDecision,
        customFields: [],
        updatedAt: stamp(0),
      },
      {
        id: 'demo_cn_5',
        productId: prodCoco,
        categoryId: catSpec,
        type: 'question',
        title: 'Open Question',
        body: 'Verify Phytosanitary + Fumigation lead time at Tuticorin?',
        x: 360,
        y: 270,
        customFields: [],
        updatedAt: stamp(0),
      },
    ],
    canvasEdges: [
      { id: 'demo_ce_1', productId: prodCoco, categoryId: catSpec, fromNodeId: 'demo_cn_1', toNodeId: 'demo_cn_2', label: 'must meet', style: 'solid', updatedAt: stamp(1) },
      { id: 'demo_ce_2', productId: prodCoco, categoryId: catSpec, fromNodeId: 'demo_cn_2', toNodeId: 'demo_cn_4', label: 'supports', style: 'solid', updatedAt: stamp(0) },
      { id: 'demo_ce_3', productId: prodCoco, categoryId: catSpec, fromNodeId: 'demo_cn_3', toNodeId: 'demo_cn_1', label: 'verifies', style: 'dashed', updatedAt: stamp(1) },
      { id: 'demo_ce_4', productId: prodCoco, categoryId: catSpec, fromNodeId: 'demo_cn_5', toNodeId: 'demo_cn_4', label: 'check first', style: 'dashed', updatedAt: stamp(0) },
    ],
    canvasStrokes: [],
    canvasArrows: [],
    resources: [
      {
        id: resCoirBoard,
        title: 'Coir Board of India — Exporter Registration & Schemes',
        url: 'https://coirboard.gov.in',
        domain: 'coirboard.gov.in',
        sourceType: 'Gov Portal',
        takeaway: 'Official RCMC registration authority for cocopeat & coir exports from India.',
        productId: prodCoco,
        categoryId: catSpec,
        tags: ['RCMC', 'Registration', 'India'],
        reviewed: true,
        createdAt: daysAgo(15),
        updatedAt: stamp(15),
      },
      {
        id: resTrademap,
        title: 'ITC Trade Map — HS 5305 Coconut Coir Import Volumes',
        url: 'https://www.trademap.org',
        domain: 'trademap.org',
        sourceType: 'Trade Data',
        takeaway: 'Check annual import growth for Netherlands, South Korea, USA, and UAE under HS 5305.',
        productId: prodCoco,
        categoryId: catMarket,
        tags: ['Trade Data', 'HS Code'],
        reviewed: true,
        createdAt: daysAgo(11),
        updatedAt: stamp(8),
      },
      {
        id: resEuImport,
        title: 'CBI EU Market Insights — Growing Media & Substrates',
        url: 'https://www.cbi.eu',
        domain: 'cbi.eu',
        sourceType: 'Market Report',
        takeaway: 'Explains why European growers shift from peat moss to washed low-EC cocopeat.',
        productId: prodCoco,
        categoryId: catMarket,
        tags: ['Europe', 'Buyer Requirements'],
        reviewed: false,
        createdAt: daysAgo(6),
        updatedAt: stamp(6),
      },
    ],
    assets: [
      {
        id: assetBlock,
        kind: 'image',
        filename: '5kg-cocopeat-sample.svg',
        mimeType: 'image/svg+xml',
        sizeBytes: 1450,
        title: '5kg Low-EC Cocopeat Block Spec Card',
        caption: 'Sample inspection notes for washed 5kg block (EC 0.41, Moisture 14.2%).',
        productId: prodCoco,
        categoryId: catSpec,
        tags: ['Sample', 'Block'],
        createdAt: daysAgo(4),
        updatedAt: stamp(4),
      },
      {
        id: assetSpecs,
        kind: 'image',
        filename: '40ft-hc-pallet-plan.svg',
        mimeType: 'image/svg+xml',
        sizeBytes: 1380,
        title: '40ft HC Container Pallet Loading Plan',
        caption: '20 ISPM-15 pallets (~4,400 blocks) layout reference.',
        productId: prodCoco,
        categoryId: catMarket,
        tags: ['Container', 'Logistics'],
        createdAt: daysAgo(2),
        updatedAt: stamp(2),
      },
    ],
    contacts: [
      {
        id: supPollachi,
        role: 'supplier',
        name: 'Pollachi Coir Mill B (Sample)',
        company: 'Kovai Coco Substrates Pvt Ltd',
        country: 'India',
        location: 'Pollachi, Tamil Nadu',
        website: 'https://example.com',
        status: 'Shortlisted',
        notes: 'Concrete drying yards, 12 MT/day capacity, willing to allow third-party SGS pre-shipment inspection.',
        pros: 'Low sand content, clean EC meter test logs, palletizing available.',
        cons: 'MOQ 1x40ft HC (22 MT); asks 40% advance.',
        productId: prodCoco,
        customFields: [
          { id: createId('cf'), label: 'MOQ', value: '1 x 40ft HC', type: 'text' },
          { id: createId('cf'), label: 'Quoted Ex-Mill', value: '₹15.5 / kg', type: 'currency' },
        ],
        linkedAssetIds: [assetBlock],
        linkedResourceIds: [],
        createdAt: daysAgo(7),
        updatedAt: stamp(1),
      },
      {
        id: supKangayam,
        role: 'supplier',
        name: 'Kangayam Coir Mill A (Sample)',
        company: 'Kongu Fibre Works',
        country: 'India',
        location: 'Kangayam, Tamil Nadu',
        status: 'On Hold',
        notes: 'Quoted lower price, but open soil drying yard during rainy season.',
        pros: 'Lowest raw rate.',
        cons: 'Higher risk of sand & inconsistent EC.',
        productId: prodCoco,
        customFields: [{ id: createId('cf'), label: 'Quoted Ex-Mill', value: '₹13.8 / kg', type: 'currency' }],
        linkedAssetIds: [],
        linkedResourceIds: [],
        createdAt: daysAgo(9),
        updatedAt: stamp(4),
      },
      {
        id: buyNl,
        role: 'buyer',
        name: 'Rotterdam Substrate Importer (Lead)',
        company: 'GreenGrow Substrates BV',
        country: 'Netherlands',
        location: 'Westland, Netherlands',
        status: 'To Contact',
        notes: 'Imports 5kg low-EC blocks & coco grow bags for tomato/bell pepper greenhouses.',
        productId: prodCoco,
        customFields: [{ id: createId('cf'), label: 'Target Incoterm', value: 'CIF Rotterdam', type: 'text' }],
        linkedAssetIds: [],
        linkedResourceIds: [resEuImport],
        createdAt: daysAgo(3),
        updatedAt: stamp(3),
      },
    ],
    exportKnowledge: [
      {
        id: 'demo_ek_1',
        topic: 'Licenses & Registrations',
        title: 'Core Indian Export Setup Checklist',
        summary: 'IEC, AD Code registration at port, GST LUT, and Coir Board RCMC.',
        content:
          '1. DGFT Importer Exporter Code (IEC)\n2. Current Bank Account + AD Code registration at Tuticorin / Chennai Customs\n3. GST Registration + LUT (for zero-rated export without IGST lockup)\n4. Product Export Council RCMC (Coir Board for cocopeat/coir)',
        productIds: [prodCoco, prodCoir],
        tags: ['IEC', 'RCMC', 'Compliance'],
        customFields: [],
        linkedResourceIds: [resCoirBoard],
        linkedAssetIds: [],
        createdAt: daysAgo(13),
        updatedAt: stamp(13),
      },
      {
        id: 'demo_ek_2',
        topic: 'Shipping & Customs Documentation',
        title: 'Phytosanitary & Fumigation for Cocopeat',
        summary: 'Mandatory plant quarantine & wooden pallet ISPM-15 compliance.',
        content:
          'Agricultural & coconut coir exports require Phytosanitary Certificate from Plant Quarantine Station.\nIf pallets are used, ensure ISPM-15 heat-treated/fumigated stamps on wood pallets so EU/Australian customs never detain cargo.',
        productIds: [prodCoco],
        tags: ['Phytosanitary', 'ISPM-15', 'Customs'],
        customFields: [],
        linkedResourceIds: [],
        linkedAssetIds: [assetSpecs],
        createdAt: daysAgo(6),
        updatedAt: stamp(6),
      },
    ],
    financialScenarios: [
      {
        id: 'demo_fin_1',
        productId: prodCoco,
        name: '40ft HC Palletized — FOB Tuticorin',
        currency: 'USD',
        incoterm: 'FOB Tuticorin',
        unitLabel: 'Metric Ton (MT)',
        unitsPerShipment: 22,
        sellingPricePerUnit: 265,
        exchangeRateToInr: 84.5,
        costItems: [
          { id: createId('ci'), name: 'Low-EC 5kg Blocks (Ex-Mill Pollachi)', amount: 185, basis: 'per_unit' },
          { id: createId('ci'), name: 'Inland Trucking (Pollachi to Tuticorin)', amount: 260, basis: 'per_shipment' },
          { id: createId('ci'), name: 'ISPM-15 Pallets & Stretch Wrap', amount: 420, basis: 'per_shipment' },
          { id: createId('ci'), name: 'CHA, Phyto & Customs Clearance', amount: 280, basis: 'per_shipment' },
          { id: createId('ci'), name: 'SGS Lab Inspection', amount: 180, basis: 'per_shipment' },
        ],
        notes: 'Realistic benchmark for 22 MT net cargo in 1x40ft HC.',
        createdAt: daysAgo(2),
        updatedAt: stamp(1),
      },
    ],
    tasks: [
      {
        id: 'demo_task_1',
        title: 'Ask Pollachi Mill B for latest SGS EC & Moisture test PDF',
        description: 'Confirm batch consistency before pricing to European buyers.',
        status: 'todo',
        priority: 'high',
        productId: prodCoco,
        categoryId: catSupplier,
        createdAt: daysAgo(2),
        updatedAt: stamp(2),
      },
      {
        id: 'demo_task_2',
        title: 'Get Tuticorin → Rotterdam 40ft HC ocean freight quote',
        description: 'Compare 2 freight forwarders for CIF pricing option.',
        status: 'in_progress',
        priority: 'medium',
        productId: prodCoco,
        categoryId: catMarket,
        createdAt: daysAgo(4),
        updatedAt: stamp(1),
      },
      {
        id: 'demo_task_3',
        title: 'Check Coir Board RCMC fee & document list',
        description: 'Review coirboard.gov.in registration page.',
        status: 'done',
        priority: 'medium',
        productId: prodCoco,
        categoryId: catSpec,
        createdAt: daysAgo(10),
        updatedAt: stamp(7),
      },
    ],
    timeline: [
      {
        id: 'demo_tl_1',
        productId: prodCoco,
        categoryId: catSupplier,
        entityType: 'entry',
        entityId: entrySupplierDecision,
        action: 'Decision Logged',
        title: 'Why I shortlisted Pollachi Mill B over Mill A',
        detail: 'Concrete yard quality outweighed ₹2/kg cheaper raw quote.',
        timestamp: daysAgo(0),
      },
      {
        id: 'demo_tl_2',
        productId: prodCoco,
        categoryId: catSupplier,
        entityType: 'revision',
        entityId: entryLandedCost,
        action: 'Updated Research',
        title: 'FOB Price & Palletization Revision ($185 → $218/MT)',
        detail: 'Added ISPM-15 pallets + SGS inspection after mill discussion.',
        timestamp: daysAgo(1),
      },
      {
        id: 'demo_tl_3',
        productId: prodCoco,
        categoryId: catSpec,
        entityType: 'revision',
        entityId: entrySpec,
        action: 'Updated Research',
        title: '5kg Low-EC Cocopeat Block Specification',
        detail: 'Tightened EC < 0.5 mS/cm and moisture 12–15% for EU buyers.',
        timestamp: daysAgo(2),
      },
      {
        id: 'demo_tl_4',
        productId: prodCoco,
        categoryId: catSpec,
        entityType: 'asset',
        entityId: assetBlock,
        action: 'Image Added',
        title: '5kg Low-EC Cocopeat Block Spec Card',
        timestamp: daysAgo(4),
      },
    ],
    resumeState: {
      lastProductId: prodCoco,
      lastTab: 'categories',
      lastCategoryId: catSupplier,
      lastEntryId: entrySupplierDecision,
      lastVisitedAt: stamp(0),
    },
    settings: {
      ...existingSettings,
      demoBannerDismissed: true,
    },
  };

  return { data, sampleBlobs };
}

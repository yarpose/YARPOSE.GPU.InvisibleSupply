/* Journey model. Translated text lives in i18n/*.json; only language-neutral data here.
   km/borders are illustrative story counters. `feeds` = stages that depend on this one. */
window.GPU_DATA = {
  countryIds: { BR: 76, CN: 156, AU: 36, MY: 458, DE: 276, JP: 392, NL: 528, US: 840, TW: 158, KR: 410, VN: 704, SG: 702 },
  steps: [
    { id: 'step-intro', own: [['1.jpg', 1344, 742]], nav: 'start', km: 0, borders: 0 },
    { id: 'step-brazil', own: [['2.jpg', 1290, 724], ['2.2.jpg', 1290, 724]], nav: 'raw_mats', lat: -14.23, lon: -51.92, cc: ['BR'], km: 500, borders: 1, risk: 3,
      players: ['Sibelco', 'The Quartz Corp'], feeds: ['step-china'] },
    { id: 'step-china', own: [['3.png', 720, 430], ['3.2.jpg', 1536, 864]], nav: 'refining', lat: 41.11, lon: 85.24, cc: ['CN'], km: 18500, borders: 2, risk: 3,
      players: ['Wacker', 'Hemlock', 'Tokuyama'], feeds: ['step-japan'] },
    { id: 'step-malaysia', own: [['4.png', 1280, 812]], nav: 'rare_earth', lat: 4.21, lon: 101.97, cc: ['MY', 'AU'], mine: { lat: -28.86, lon: 122.17 }, km: 21000, borders: 6, risk: 4,
      players: ['Lynas'], feeds: ['step-netherlands'] },
    { id: 'step-germany', nav: 'chemicals', lat: 51.16, lon: 10.45, cc: ['DE'], km: 24000, borders: 8, risk: 5,
      players: ['ZEISS SMT', 'TRUMPF', 'Merck KGaA', 'BASF'], feeds: ['step-netherlands', 'step-taiwan'] },
    { id: 'step-japan', nav: 'precision', lat: 36.20, lon: 138.25, cc: ['JP'], km: 26500, borders: 12, risk: 4,
      players: ['Shin-Etsu', 'SUMCO', 'JSR', 'Tokyo Ohka Kogyo'], feeds: ['step-taiwan'] },
    { id: 'step-netherlands', own: [['7.jpg', 1280, 727], ['7.2.jpg', 768, 512]], nav: 'asml', lat: 52.13, lon: 5.29, cc: ['NL'], km: 28500, borders: 20, risk: 5,
      players: ['ASML'], feeds: ['step-taiwan'] },
    { id: 'step-usa', nav: 'us_components', lat: 32.71, lon: -117.16, cc: ['US'], km: 35000, borders: 25, risk: 4,
      players: ['Cymer', 'Applied Materials', 'Lam Research', 'KLA', 'Synopsys', 'Cadence'], feeds: ['step-netherlands', 'step-taiwan'] },
    { id: 'step-taiwan', nav: 'fabrication', lat: 23.69, lon: 120.96, cc: ['TW'], km: 40000, borders: 40, risk: 5,
      players: ['TSMC'], feeds: ['step-assembly'] },
    { id: 'step-korea', nav: 'hbm', lat: 35.90, lon: 127.76, cc: ['KR'], km: 41500, borders: 48, risk: 5,
      players: ['SK hynix', 'Samsung', 'Micron'], feeds: ['step-taiwan'] },
    { id: 'step-substrates', nav: 'substrates', lat: 35.6, lon: 139.6, cc: ['JP'], km: 42500, borders: 55, risk: 4,
      players: ['Ibiden', 'Shinko', 'Unimicron', 'Ajinomoto'], feeds: ['step-taiwan'] },
    { id: 'step-assembly', nav: 'assembly', lat: 14.05, lon: 108.27, cc: ['VN'], km: 43200, borders: 65, risk: 2,
      players: ['Foxconn', 'Quanta', 'Wistron'], feeds: ['step-distribution'] },
    { id: 'step-distribution', nav: 'logistics', lat: 1.35, lon: 103.81, cc: ['SG'], km: 43900, borders: 75, risk: 2,
      players: ['PSA', 'SATS'], feeds: ['step-end'] },
    { id: 'step-end', nav: 'end', lat: 34.05, lon: -118.24, cc: ['US'], km: 44600, borders: 90, risk: 3,
      players: ['AWS', 'Microsoft', 'Google', 'Meta'], feeds: [] },
    { id: 'step-conclusion', own: [['end.png', 720, 389]], nav: 'conclusion', km: 44600, borders: 90 }
  ],
  sources: [
    ['TSMC – Company profile (2025 capacity)', 'https://investor.tsmc.com/fundamentals'],
    ['Counterpoint Research – HBM shipment share 2026–2027', 'https://counterpointresearch.com/en/insights/hbm-2027-samsung-shipment-share-lead'],
    ['MPA Singapore – Annual Report 2025', 'https://www.mpa.gov.sg/api/media/f520f5e0-28b0-49bc-8785-86134fadfbc8/MPA-AR2025.pdf'],
    ['ITIF – China and polysilicon (2025)', 'https://www2.itif.org/2025-china-polysilicon.pdf'],
    ['Lynas Rare Earths', 'https://lynasrareearths.com/'],
    ['TRUMPF – EUV drive laser', 'https://trumpf.com/en_GB/products/lasers/euv-drive-laser'],
    ['ASML – EUV lithography systems', 'https://www.asml.com/products/euv-lithography-systems'],
    ["Tom's Hardware – TSMC CoWoS capacity", 'https://www.tomshardware.com/tech-industry/why-tsmc-grew-four-times-faster-than-its-foundry-rivals-in-2025']
  ]
};
window.GPU_PHOTOS = window.GPU_PHOTOS || {};

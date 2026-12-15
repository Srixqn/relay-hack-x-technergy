const ago = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export const sampleActivity = {
  source: 'Fictional sample data for UI preview — not live social posts',
  cached: false,
  candidateCount: 3,
  returnedPostCount: 6,
  topics: [
    {
      id: 'sample-launch', query: 'Example product launch', traffic: 'Sample topic',
      brandCount: 3, postCount: 3, recentPostCount: 2, interactions: 814, evidenceStatus: 'observed',
      examples: [
        { id: 's1', author: 'Northline Studio', text: 'Fictional example: a short product demo tied to a launch moment.', createdAt: ago(5), url: 'https://example.com/northline', postType: 'video', reactions: 280, comments: 24, shares: 11 },
        { id: 's2', author: 'Daymark Goods', text: 'Fictional example: a behind-the-scenes clip joining the same conversation.', createdAt: ago(19), url: 'https://example.com/daymark', postType: 'reel', reactions: 193, comments: 17, shares: 8 },
        { id: 's3', author: 'Loop and Leaf', text: 'Fictional example: a brand connects the launch to its audience.', createdAt: ago(60), url: 'https://example.com/loopleaf', postType: 'photo', reactions: 220, comments: 31, shares: 30 },
      ],
    },
    {
      id: 'sample-culture', query: 'Example cultural moment', traffic: 'Sample topic',
      brandCount: 2, postCount: 2, recentPostCount: 2, interactions: 436, evidenceStatus: 'observed',
      examples: [
        { id: 's4', author: 'Northline Studio', text: 'Fictional example: a brand adapts a cultural conversation to its own tone.', createdAt: ago(8), url: 'https://example.com/northline-culture', postType: 'photo', reactions: 180, comments: 15, shares: 5 },
        { id: 's5', author: 'Bright Kettle', text: 'Fictional example: a light meme response from a business Page.', createdAt: ago(20), url: 'https://example.com/bright-kettle', postType: 'reel', reactions: 201, comments: 21, shares: 14 },
      ],
    },
    {
      id: 'sample-seasonal', query: 'Example seasonal topic', traffic: 'Sample topic',
      brandCount: 0, postCount: 0, recentPostCount: 0, interactions: 0, evidenceStatus: 'no-observed-posts', examples: [],
    },
  ],
};

export const technergyOfflinePreview = {
  sourceUrl: 'https://technergy.com.np/',
  title: 'Technergy - Build Your Digital Success With Us',
  description: 'Creative Agency based in Kathmandu, Nepal.',
  imageUrl: 'https://technergy.com.np/icon.svg?icon.0gz-wc2w1lqkm.svg',
  themeColor: '',
  observedColors: [
    { hex: '#000000', occurrences: 49 },
    { hex: '#FFFFFF', occurrences: 31 },
    { hex: '#133F4A', occurrences: 19 },
    { hex: '#101719', occurrences: 12 },
    { hex: '#1F1F1F', occurrences: 7 },
    { hex: '#355262', occurrences: 5 },
    { hex: '#F9F9F9', occurrences: 5 },
    { hex: '#F4F4F0', occurrences: 4 },
    { hex: '#111111', occurrences: 4 },
    { hex: '#FFD34D', occurrences: 3 },
    { hex: '#FF4D4D', occurrences: 2 },
    { hex: '#E40014', occurrences: 1 },
  ],
  pageSummaryText: 'Build Your Digital Success With Us.',
  stylesheetsRead: 2,
  offlinePreviewDate: '2026-12-15',
};

export function getTechnergyOfflinePreview(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    const supportedPort = !url.port || ['80', '443'].includes(url.port);
    if (hostname !== 'technergy.com.np' || !['http:', 'https:'].includes(url.protocol)
      || !supportedPort || url.username || url.password) return null;

    return {
      ...technergyOfflinePreview,
      offlinePreview: true,
      offlinePreviewNote: `Live inspection was unavailable. Showing a saved Technergy website snapshot captured on ${technergyOfflinePreview.offlinePreviewDate}. Its image and observed site colors come from that dated snapshot, not a current fetch.`,
    };
  } catch {
    return null;
  }
}

import { z } from 'zod';
import { defineComponent } from './define';

export const MapView = defineComponent({
  type: 'MapView',
  label: 'Map',
  category: 'Media',
  description: 'Interactive map view centered on coordinates with an optional marker.',
  propsSchema: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      zoom: z.number().min(1).max(20).optional(),
      markerTitle: z.string().optional(),
      showsUserLocation: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    latitude: 37.7749,
    longitude: -122.4194,
    zoom: 12,
    markerTitle: 'Location',
    showsUserLocation: false,
  },
  defaultStyle: { width: '100%', height: 220, borderRadius: 12 },
  acceptsChildren: false,
  fields: [
    { kind: 'number', key: 'latitude', label: 'Latitude' },
    { kind: 'number', key: 'longitude', label: 'Longitude' },
    { kind: 'number', key: 'zoom', label: 'Zoom (1-20)' },
    { kind: 'text', key: 'markerTitle', label: 'Marker title' },
    { kind: 'boolean', key: 'showsUserLocation', label: 'Show user location' },
  ],
});

export const Chart = defineComponent({
  type: 'Chart',
  label: 'Chart',
  category: 'Advanced',
  description: 'Data visualization chart (bar, line, or pie) from Label:Value pairs.',
  propsSchema: z
    .object({
      chartType: z.enum(['bar', 'line', 'pie']),
      title: z.string().optional(),
      data: z.string(),
      color: z.string().optional(),
      showValues: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    chartType: 'bar',
    title: 'Weekly Activity',
    data: 'Mon:40,Tue:65,Wed:52,Thu:80,Fri:70',
    color: '#4f46e5',
    showValues: true,
  },
  defaultStyle: {
    width: '100%',
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'select', key: 'chartType', label: 'Chart type', options: ['bar', 'line', 'pie'] },
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'text', key: 'data', label: 'Data (Label:Value, ...)' },
    { kind: 'color', key: 'color', label: 'Accent color' },
    { kind: 'boolean', key: 'showValues', label: 'Show values' },
  ],
});

export const Video = defineComponent({
  type: 'Video',
  label: 'Video',
  category: 'Media',
  description: 'Video player supporting MP4/HLS streams and playback controls.',
  propsSchema: z
    .object({
      uri: z.string(),
      posterUri: z.string().optional(),
      autoplay: z.boolean().optional(),
      loop: z.boolean().optional(),
      muted: z.boolean().optional(),
      controls: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    uri: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    autoplay: false,
    loop: false,
    muted: false,
    controls: true,
  },
  defaultStyle: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#0f172a',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'uri', label: 'Video URL' },
    { kind: 'text', key: 'posterUri', label: 'Poster image URL' },
    { kind: 'boolean', key: 'controls', label: 'Show controls' },
    { kind: 'boolean', key: 'autoplay', label: 'Autoplay' },
    { kind: 'boolean', key: 'loop', label: 'Loop' },
    { kind: 'boolean', key: 'muted', label: 'Muted' },
  ],
});

export const Audio = defineComponent({
  type: 'Audio',
  label: 'Audio',
  category: 'Media',
  description: 'Audio player card with track metadata and playback controls.',
  propsSchema: z
    .object({
      uri: z.string(),
      title: z.string().optional(),
      artist: z.string().optional(),
      autoplay: z.boolean().optional(),
      loop: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    uri: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    title: 'Audio Track',
    artist: 'Artist',
    autoplay: false,
    loop: false,
  },
  defaultStyle: {
    width: '100%',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'uri', label: 'Audio URL' },
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'text', key: 'artist', label: 'Artist' },
    { kind: 'boolean', key: 'autoplay', label: 'Autoplay' },
    { kind: 'boolean', key: 'loop', label: 'Loop' },
  ],
});

export const WebView = defineComponent({
  type: 'WebView',
  label: 'WebView',
  category: 'Advanced',
  description: 'Embedded web page container for external URLs.',
  propsSchema: z
    .object({
      uri: z.string(),
      title: z.string().optional(),
      allowsInlineMedia: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    uri: 'https://example.com',
    title: 'Embedded Web Page',
    allowsInlineMedia: true,
  },
  defaultStyle: {
    width: '100%',
    height: 320,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'uri', label: 'Page URL' },
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'boolean', key: 'allowsInlineMedia', label: 'Allow inline media' },
  ],
});

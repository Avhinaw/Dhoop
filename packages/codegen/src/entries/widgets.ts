import {
  AudioComponent,
  ChartComponent,
  MapViewComponent,
  VideoComponent,
  WebViewComponent,
} from '@dhoop/schema';
import { defineCodegen } from '../define';
import { jsString } from '../jsx';

export const mapViewCodegen = defineCodegen(
  MapViewComponent,
  ['View', 'Text'],
  ({ props, styleAttrs }) => {
    const lat = props.latitude.toFixed(4);
    const lon = props.longitude.toFixed(4);
    const title = props.markerTitle || 'Map Location';
    return {
      tag: 'View',
      attrs: styleAttrs,
      children: [
        `<Text style={{ fontSize: 14, fontWeight: '600', color: '#0c4a6e' }}>${title}</Text>`,
        `<Text style={{ fontSize: 12, color: '#0369a1' }}>${lat}, ${lon} (Zoom ${props.zoom ?? 12})</Text>`,
      ],
    };
  },
);

export const chartCodegen = defineCodegen(
  ChartComponent,
  ['View', 'Text'],
  ({ props, styleAttrs }) => {
    const items = props.data
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [labelPart, valuePart] = part.split(':');
        const value = Number(valuePart);
        return {
          label: (labelPart ?? '').trim() || 'Item',
          value: Number.isFinite(value) && value >= 0 ? value : 0,
        };
      });
    const max = Math.max(1, ...items.map((d) => d.value));
    const accent = props.color || '#4f46e5';

    const children: string[] = [];
    if (props.title) {
      children.push(`<Text style={{ fontSize: 15, fontWeight: '600', color: '#0f172a', marginBottom: 8 }}>${props.title}</Text>`);
    }

    const bars = items
      .map((item) => {
        const h = Math.max(8, Math.round((item.value / max) * 84));
        return `<View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>` +
          (props.showValues ? `<Text style={{ fontSize: 10, color: '#64748b' }}>${item.value}</Text>` : '') +
          `<View style={{ width: '100%', height: ${h}, backgroundColor: ${jsString(accent)}, borderRadius: 6 }} />` +
          `<Text style={{ fontSize: 11, color: '#475569' }}>${item.label}</Text>` +
          `</View>`;
      })
      .join('');

    children.push(`<View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>${bars}</View>`);

    return {
      tag: 'View',
      attrs: styleAttrs,
      children,
    };
  },
);

export const videoCodegen = defineCodegen(
  VideoComponent,
  ['View', 'Text', 'TouchableOpacity', 'Linking'],
  ({ props, styleAttrs }) => ({
    tag: 'View',
    attrs: styleAttrs,
    children: [
      `<TouchableOpacity onPress={() => Linking.openURL(${jsString(props.uri)})} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>` +
        `<Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '600' }}>Play Video</Text>` +
        `</TouchableOpacity>`,
    ],
  }),
);

export const audioCodegen = defineCodegen(
  AudioComponent,
  ['View', 'Text', 'TouchableOpacity', 'Linking'],
  ({ props, styleAttrs }) => ({
    tag: 'View',
    attrs: styleAttrs,
    children: [
      `<Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>${props.title || 'Audio Track'}</Text>`,
      ...(props.artist
        ? [`<Text style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>${props.artist}</Text>`]
        : []),
      `<TouchableOpacity onPress={() => Linking.openURL(${jsString(props.uri)})} style={{ paddingVertical: 6 }}>` +
        `<Text style={{ color: '#4f46e5', fontSize: 13, fontWeight: '600' }}>Play Audio</Text>` +
        `</TouchableOpacity>`,
    ],
  }),
);

export const webViewCodegen = defineCodegen(
  WebViewComponent,
  ['View', 'Text', 'TouchableOpacity', 'Linking'],
  ({ props, styleAttrs }) => ({
    tag: 'View',
    attrs: styleAttrs,
    children: [
      `<TouchableOpacity onPress={() => Linking.openURL(${jsString(props.uri)})} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>` +
        `<Text style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>${props.title || 'Open Web Page'}</Text>` +
        `<Text style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>${props.uri}</Text>` +
        `</TouchableOpacity>`,
    ],
  }),
);

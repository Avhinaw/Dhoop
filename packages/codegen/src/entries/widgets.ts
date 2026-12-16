import {
  AudioComponent,
  ChartComponent,
  MapViewComponent,
  VideoComponent,
  WebViewComponent,
} from '@dhoop/schema';
import { defineCodegen } from '../define';
import { jsString } from '../jsx';

function parseJsonArray<T>(raw: string | undefined): T[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export const mapViewCodegen = defineCodegen(
  MapViewComponent,
  [],
  ({ props, styleAttrs }) => {
    const latDelta = props.latitudeDelta ?? 0.04;
    const lonDelta = props.longitudeDelta ?? 0.04;
    const attrs: string[] = [
      `initialRegion={{ latitude: ${props.latitude}, longitude: ${props.longitude}, latitudeDelta: ${latDelta}, longitudeDelta: ${lonDelta} }}`,
    ];

    if (props.mapType && props.mapType !== 'standard') {
      attrs.push(`mapType=${jsString(props.mapType)}`);
    }
    if (props.customMapStyle?.trim()) {
      try {
        const parsedStyle = JSON.parse(props.customMapStyle);
        attrs.push(`customMapStyle={${JSON.stringify(parsedStyle)}}`);
      } catch {
        // Skip invalid JSON so generated TypeScript remains valid.
      }
    }

    const boolProps: [keyof typeof props, boolean | undefined][] = [
      ['showsUserLocation', props.showsUserLocation],
      ['showsMyLocationButton', props.showsMyLocationButton],
      ['showsCompass', props.showsCompass],
      ['showsScale', props.showsScale],
      ['showsTraffic', props.showsTraffic],
      ['showsBuildings', props.showsBuildings],
      ['zoomEnabled', props.zoomEnabled],
      ['scrollEnabled', props.scrollEnabled],
      ['rotateEnabled', props.rotateEnabled],
      ['pitchEnabled', props.pitchEnabled],
    ];
    for (const [key, val] of boolProps) {
      if (typeof val === 'boolean') {
        attrs.push(`${String(key)}={${val}}`);
      }
    }
    attrs.push(...styleAttrs);

    const children: string[] = [];
    if (props.showMarker ?? true) {
      const markerAttrs = [`coordinate={{ latitude: ${props.latitude}, longitude: ${props.longitude} }}`];
      if (props.markerTitle) markerAttrs.push(`title=${jsString(props.markerTitle)}`);
      if (props.markerDescription) markerAttrs.push(`description=${jsString(props.markerDescription)}`);
      if (props.markerColor) markerAttrs.push(`pinColor=${jsString(props.markerColor)}`);
      children.push(`<Marker ${markerAttrs.join(' ')} />`);
    }

    const extraMarkers = parseJsonArray<{
      latitude?: number;
      longitude?: number;
      title?: string;
      description?: string;
      pinColor?: string;
    }>(props.markersJson);
    for (const m of extraMarkers) {
      if (typeof m.latitude !== 'number' || typeof m.longitude !== 'number') continue;
      const mAttrs = [`coordinate={{ latitude: ${m.latitude}, longitude: ${m.longitude} }}`];
      if (m.title) mAttrs.push(`title=${jsString(m.title)}`);
      if (m.description) mAttrs.push(`description=${jsString(m.description)}`);
      if (m.pinColor) mAttrs.push(`pinColor=${jsString(m.pinColor)}`);
      children.push(`<Marker ${mAttrs.join(' ')} />`);
    }

    if (typeof props.circleRadius === 'number' && props.circleRadius > 0) {
      const fill = props.circleColor || 'rgba(79, 70, 229, 0.2)';
      children.push(
        `<Circle center={{ latitude: ${props.latitude}, longitude: ${props.longitude} }} radius={${props.circleRadius}} fillColor=${jsString(fill)} strokeColor=${jsString(props.polylineColor || '#4f46e5')} strokeWidth={2} />`,
      );
    }

    const polylineCoords = parseJsonArray<{ latitude?: number; longitude?: number }>(props.polylineJson).filter(
      (pt): pt is { latitude: number; longitude: number } =>
        typeof pt.latitude === 'number' && typeof pt.longitude === 'number',
    );
    if (polylineCoords.length > 1) {
      children.push(
        `<Polyline coordinates={${JSON.stringify(polylineCoords)}} strokeColor=${jsString(props.polylineColor || '#4f46e5')} strokeWidth={3} />`,
      );
    }

    return {
      tag: 'MapView',
      attrs,
      children,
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

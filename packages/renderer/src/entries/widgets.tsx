import { Text as RNText, View as RNView } from 'react-native';
import {
  AudioComponent,
  ChartComponent,
  MapViewComponent,
  VideoComponent,
  WebViewComponent,
} from '@dhoop/schema';
import { defineRenderer } from '../define';

interface ChartDatum {
  label: string;
  value: number;
}

function parseChartData(raw: string): ChartDatum[] {
  return raw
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
}

function parseJsonArray<T>(raw: string | undefined): T[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export const mapViewRenderer = defineRenderer(MapViewComponent, ({ props, style }) => {
  const lat = props.latitude;
  const lon = props.longitude;
  const zoom = props.zoom ?? 12;
  const halfLat = props.latitudeDelta ? props.latitudeDelta / 2 : 180 / Math.pow(2, zoom);
  const halfLon = props.longitudeDelta ? props.longitudeDelta / 2 : 360 / Math.pow(2, zoom);
  const bbox = [lon - halfLon, lat - halfLat, lon + halfLon, lat + halfLat].join(',');
  const showMarker = props.showMarker ?? true;
  const markerParam = showMarker ? `&marker=${lat},${lon}` : '';
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${markerParam}`;

  const extraMarkers = parseJsonArray<{ latitude: number; longitude: number }>(props.markersJson);
  const polylinePts = parseJsonArray<{ latitude: number; longitude: number }>(props.polylineJson);
  const mapType = props.mapType ?? 'standard';
  const hasCustomStyle = Boolean(props.customMapStyle?.trim());

  const mapFilter =
    mapType === 'satellite' || mapType === 'hybrid'
      ? 'saturate(1.25) contrast(1.08)'
      : hasCustomStyle
        ? 'invert(0.88) hue-rotate(180deg) contrast(0.95)'
        : undefined;

  return (
    <RNView
      style={[
        {
          backgroundColor: '#e0f2fe',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#bae6fd',
          overflow: 'hidden',
          position: 'relative',
          minHeight: 180,
        },
        style,
      ]}
    >
      <iframe
        src={mapUrl}
        title={props.markerTitle || 'Map'}
        style={{
          width: '100%',
          height: '100%',
          minHeight: 180,
          border: 'none',
          display: 'block',
          pointerEvents: props.scrollEnabled === false && props.zoomEnabled === false ? 'none' : 'auto',
          filter: mapFilter,
        }}
      />

      {/* Top HUD: mapType + overlays */}
      <RNView
        style={{
          position: 'absolute',
          top: 8,
          left: 8,
          right: 8,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <RNView
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 6,
            flexDirection: 'row',
            gap: 6,
          }}
        >
          <RNText style={{ fontSize: 11, fontWeight: '600', color: '#ffffff' }}>
            {mapType.toUpperCase()}
          </RNText>
          {props.showsTraffic ? (
            <RNText style={{ fontSize: 11, color: '#fbbf24' }}>· Traffic</RNText>
          ) : null}
          {extraMarkers.length > 0 ? (
            <RNText style={{ fontSize: 11, color: '#93c5fd' }}>{`· +${extraMarkers.length} pins`}</RNText>
          ) : null}
          {props.circleRadius ? (
            <RNText style={{ fontSize: 11, color: '#a5b4fc' }}>{`· ${props.circleRadius}m`}</RNText>
          ) : null}
          {polylinePts.length > 1 ? (
            <RNText style={{ fontSize: 11, color: '#6ee7b7' }}>{`· Route (${polylinePts.length})`}</RNText>
          ) : null}
        </RNView>

        <RNView style={{ flexDirection: 'row', gap: 4 }}>
          {props.showsCompass !== false ? (
            <RNView
              style={{
                backgroundColor: 'rgba(255,255,255,0.9)',
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 3,
              }}
            >
              <RNText style={{ fontSize: 11, color: '#0f172a' }}>🧭</RNText>
            </RNView>
          ) : null}
          {props.showsMyLocationButton || props.showsUserLocation ? (
            <RNView
              style={{
                backgroundColor: 'rgba(255,255,255,0.9)',
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 3,
              }}
            >
              <RNText style={{ fontSize: 11, color: '#0284c7' }}>◎</RNText>
            </RNView>
          ) : null}
        </RNView>
      </RNView>

      {/* Bottom marker callout */}
      {showMarker && (props.markerTitle || props.markerDescription) ? (
        <RNView
          style={{
            position: 'absolute',
            bottom: 8,
            left: 8,
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            borderLeftWidth: 3,
            borderColor: props.markerColor || '#ef4444',
            maxWidth: '80%',
          }}
        >
          {props.markerTitle ? (
            <RNText style={{ fontSize: 12, fontWeight: '600', color: '#0f172a' }} numberOfLines={1}>
              {props.markerTitle}
            </RNText>
          ) : null}
          {props.markerDescription ? (
            <RNText style={{ fontSize: 11, color: '#475569' }} numberOfLines={1}>
              {props.markerDescription}
            </RNText>
          ) : null}
        </RNView>
      ) : null}
    </RNView>
  );
});

export const chartRenderer = defineRenderer(ChartComponent, ({ props, style }) => {
  const items = parseChartData(props.data);
  const max = Math.max(1, ...items.map((d) => d.value));
  const accent = props.color || '#4f46e5';

  return (
    <RNView style={[{ gap: 10 }, style]}>
      {props.title ? (
        <RNText style={{ fontSize: 15, fontWeight: '600', color: '#0f172a' }}>{props.title}</RNText>
      ) : null}

      {props.chartType === 'pie' ? (
        <RNView style={{ gap: 6 }}>
          {items.map((item, idx) => {
            const total = Math.max(1, items.reduce((s, d) => s + d.value, 0));
            const pct = Math.round((item.value / total) * 100);
            return (
              <RNView
                key={`${item.label}-${idx}`}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <RNText style={{ fontSize: 12, color: '#334155' }}>{item.label}</RNText>
                <RNText style={{ fontSize: 12, fontWeight: '600', color: accent }}>
                  {props.showValues ? `${item.value} (${pct}%)` : `${pct}%`}
                </RNText>
              </RNView>
            );
          })}
        </RNView>
      ) : (
        <RNView style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
          {items.map((item, idx) => {
            const barHeight = Math.max(8, Math.round((item.value / max) * 84));
            return (
              <RNView
                key={`${item.label}-${idx}`}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}
              >
                {props.showValues ? (
                  <RNText style={{ fontSize: 10, color: '#64748b' }}>{String(item.value)}</RNText>
                ) : null}
                <RNView
                  style={{
                    width: props.chartType === 'line' ? 10 : '100%',
                    height: barHeight,
                    backgroundColor: accent,
                    borderRadius: 6,
                  }}
                />
                <RNText style={{ fontSize: 11, color: '#475569' }} numberOfLines={1}>
                  {item.label}
                </RNText>
              </RNView>
            );
          })}
        </RNView>
      )}
    </RNView>
  );
});

export const videoRenderer = defineRenderer(VideoComponent, ({ props, style }) => (
  <RNView style={[{ overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }, style]}>
    {props.uri ? (
      <video
        src={props.uri}
        poster={props.posterUri || undefined}
        controls={props.controls ?? true}
        autoPlay={props.autoplay ?? false}
        loop={props.loop ?? false}
        muted={props.muted ?? false}
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    ) : (
      <RNText style={{ color: '#94a3b8', fontSize: 13 }}>No video URL set</RNText>
    )}
  </RNView>
));

export const audioRenderer = defineRenderer(AudioComponent, ({ props, style }) => (
  <RNView style={[{ gap: 8 }, style]}>
    <RNView style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <RNView style={{ gap: 2 }}>
        <RNText style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>
          {props.title || 'Audio Track'}
        </RNText>
        {props.artist ? (
          <RNText style={{ fontSize: 12, color: '#64748b' }}>{props.artist}</RNText>
        ) : null}
      </RNView>
      <RNText style={{ fontSize: 18 }}>🎵</RNText>
    </RNView>
    {props.uri ? (
      <audio
        src={props.uri}
        controls
        autoPlay={props.autoplay ?? false}
        loop={props.loop ?? false}
        style={{ width: '100%', height: 36 }}
      />
    ) : (
      <RNText style={{ color: '#94a3b8', fontSize: 12 }}>No audio URL set</RNText>
    )}
  </RNView>
));

export const webViewRenderer = defineRenderer(WebViewComponent, ({ props, style }) => (
  <RNView style={[{ overflow: 'hidden' }, style]}>
    <RNView
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: '#f1f5f9',
        borderBottomWidth: 1,
        borderColor: '#e2e8f0',
      }}
    >
      <RNText style={{ fontSize: 12, fontWeight: '600', color: '#334155' }} numberOfLines={1}>
        {props.title || props.uri}
      </RNText>
      <RNText style={{ fontSize: 10, color: '#64748b' }} numberOfLines={1}>
        {props.uri}
      </RNText>
    </RNView>
    {props.uri ? (
      <iframe
        src={props.uri}
        title={props.title || 'WebView'}
        sandbox="allow-scripts allow-same-origin allow-forms"
        style={{ width: '100%', flex: 1, border: 'none', minHeight: 200 }}
      />
    ) : (
      <RNView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <RNText style={{ color: '#94a3b8', fontSize: 13 }}>No URL set</RNText>
      </RNView>
    )}
  </RNView>
));

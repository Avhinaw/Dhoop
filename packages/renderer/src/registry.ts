import type { RendererEntry } from './define';
import { buttonRenderer } from './entries/button';
import {
  activityIndicatorRenderer,
  alertRenderer,
  flatListRenderer,
  imageRenderer,
  modalRenderer,
  pressableRenderer,
  scrollViewRenderer,
  sectionListRenderer,
  switchRenderer,
  textInputRenderer,
} from './entries/native';
import {
  avatarRenderer,
  badgeRenderer,
  cardRenderer,
  dividerRenderer,
  iconRenderer,
  linearGradientRenderer,
  progressBarRenderer,
} from './entries/modern';
import {
  audioRenderer,
  chartRenderer,
  mapViewRenderer,
  videoRenderer,
  webViewRenderer,
} from './entries/widgets';
import { textRenderer } from './entries/text';
import { viewRenderer } from './entries/view';

// To add a component: create its entry in ./entries and add it here.
const entries: RendererEntry[] = [
  viewRenderer,
  textRenderer,
  buttonRenderer,
  textInputRenderer,
  imageRenderer,
  scrollViewRenderer,
  pressableRenderer,
  switchRenderer,
  flatListRenderer,
  sectionListRenderer,
  alertRenderer,
  activityIndicatorRenderer,
  modalRenderer,
  linearGradientRenderer,
  cardRenderer,
  badgeRenderer,
  avatarRenderer,
  dividerRenderer,
  progressBarRenderer,
  iconRenderer,
  mapViewRenderer,
  chartRenderer,
  videoRenderer,
  audioRenderer,
  webViewRenderer,
];

const byType = new Map(entries.map((e) => [e.type, e]));

export function getRenderer(type: string): RendererEntry | undefined {
  return byType.get(type);
}

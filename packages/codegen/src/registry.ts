import type { CodegenEntry } from './define';
import { buttonCodegen } from './entries/button';
import {
  activityIndicatorCodegen,
  alertCodegen,
  flatListCodegen,
  imageCodegen,
  modalCodegen,
  pressableCodegen,
  scrollViewCodegen,
  sectionListCodegen,
  switchCodegen,
  textInputCodegen,
} from './entries/native';
import {
  avatarCodegen,
  badgeCodegen,
  bottomSheetCodegen,
  cardCodegen,
  carouselCodegen,
  checkboxCodegen,
  dividerCodegen,
  iconCodegen,
  linearGradientCodegen,
  progressBarCodegen,
  repeaterCodegen,
  selectCodegen,
  tabsCodegen,
} from './entries/modern';
import {
  audioCodegen,
  chartCodegen,
  mapViewCodegen,
  videoCodegen,
  webViewCodegen,
} from './entries/widgets';
import { textCodegen } from './entries/text';
import { viewCodegen } from './entries/view';

// To add a component: create its entry in ./entries and add it here.
const entries: CodegenEntry[] = [
  viewCodegen,
  textCodegen,
  buttonCodegen,
  textInputCodegen,
  imageCodegen,
  scrollViewCodegen,
  pressableCodegen,
  switchCodegen,
  flatListCodegen,
  sectionListCodegen,
  alertCodegen,
  activityIndicatorCodegen,
  modalCodegen,
  linearGradientCodegen,
  cardCodegen,
  badgeCodegen,
  avatarCodegen,
  dividerCodegen,
  progressBarCodegen,
  iconCodegen,
  repeaterCodegen,
  tabsCodegen,
  bottomSheetCodegen,
  carouselCodegen,
  checkboxCodegen,
  selectCodegen,
  mapViewCodegen,
  chartCodegen,
  videoCodegen,
  audioCodegen,
  webViewCodegen,
];

const byType = new Map(entries.map((e) => [e.type, e]));

export function getCodegen(type: string): CodegenEntry | undefined {
  return byType.get(type);
}
